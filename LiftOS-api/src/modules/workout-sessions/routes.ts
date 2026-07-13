import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireEntitlement } from '../../middleware/entitlement.js';
import { detectAndPersistPRs } from '../../utils/prs.js';
import { handleIdempotency, persistIdempotencyResponse } from '../../utils/idempotency.js';

const startSchema = z.object({
  name: z.string().min(1).max(120),
});

const setSchema = z.object({
  weight: z.number().nullable().optional(),
  reps: z.number().int().nullable().optional(),
  rpe: z.number().nullable().optional(),
  completed: z.boolean().default(false),
  isWarmup: z.boolean().default(false),
});

const sessionExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  sets: z.array(setSchema),
});

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  exercises: z.array(sessionExerciseSchema),
});

const listQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) });

function mapSessionForList(session: any) {
  return {
    id: session.id,
    name: session.name,
    status: session.status,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    totalVolume: session.totalVolume,
    totalSets: session.totalSets,
    exercises: session.exercises.map((exercise: any) => ({
      id: exercise.id,
      exercise: {
        id: exercise.exercise.id,
        name: exercise.exercise.name,
        primaryMuscle: exercise.exercise.primaryMuscle,
        category: exercise.exercise.category.toLowerCase(),
      },
      sets: exercise.sets.map((set: any) => ({
        id: set.id,
        weight: set.weight,
        reps: set.reps,
        rpe: set.rpe,
        completed: set.completed,
        isWarmup: set.isWarmup,
      })),
    })),
  };
}

export const workoutSessionRoutes: FastifyPluginAsync = async (fastify) => {
  const secure = { preHandler: [fastify.authenticate, requireEntitlement] as any[] };

  fastify.post('/workout-sessions', secure, async (request, reply) => {
    const input = startSchema.parse(request.body);
    const userId = request.authUser.id;
    const idempotency = await handleIdempotency(request, reply, userId, 'POST:/workout-sessions');
    if (idempotency.replayed) return;

    const created = await fastify.prisma.workoutSession.create({
      data: {
        userId,
        name: input.name,
        startedAt: new Date(),
        status: 'ACTIVE',
      },
    });

    const response = {
      id: created.id,
      name: created.name,
      status: created.status,
      startedAt: created.startedAt.toISOString(),
    };

    await persistIdempotencyResponse({
      request,
      userId,
      route: 'POST:/workout-sessions',
      key: idempotency.key,
      hash: idempotency.hash,
      statusCode: 201,
      responseBody: response,
    });

    return reply.code(201).send(response);
  });

  fastify.patch('/workout-sessions/:id', secure, async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const input = patchSchema.parse(request.body);
    const userId = request.authUser.id;
    const route = 'PATCH:/workout-sessions/:id';
    const idempotency = await handleIdempotency(request, reply, userId, route);
    if (idempotency.replayed) return;

    const existing = await fastify.prisma.workoutSession.findFirst({
      where: { id: params.id, userId, deletedAt: null },
    });
    if (!existing) return reply.code(404).send({ error: 'Workout session not found' });
    if (existing.status !== 'ACTIVE') return reply.code(409).send({ error: 'Only active sessions can be updated' });

    await fastify.prisma.$transaction(async (tx) => {
      await tx.workoutSession.update({
        where: { id: params.id },
        data: { name: input.name },
      });

      await tx.sessionExercise.deleteMany({ where: { workoutSessionId: params.id } });

      for (const [exerciseIndex, exercise] of input.exercises.entries()) {
        const createdExercise = await tx.sessionExercise.create({
          data: {
            workoutSessionId: params.id,
            exerciseId: exercise.exerciseId,
            orderIndex: exerciseIndex,
          },
        });

        if (exercise.sets.length > 0) {
          await tx.sessionSet.createMany({
            data: exercise.sets.map((set, setIndex) => ({
              sessionExerciseId: createdExercise.id,
              orderIndex: setIndex,
              weight: set.weight ?? null,
              reps: set.reps ?? null,
              rpe: set.rpe ?? null,
              completed: set.completed,
              isWarmup: set.isWarmup,
            })),
          });
        }
      }
    });

    const fresh = await fastify.prisma.workoutSession.findUnique({
      where: { id: params.id },
      include: {
        exercises: {
          orderBy: { orderIndex: 'asc' },
          include: {
            exercise: true,
            sets: { orderBy: { orderIndex: 'asc' } },
          },
        },
      },
    });

    const response = mapSessionForList(fresh);

    await persistIdempotencyResponse({
      request,
      userId,
      route,
      key: idempotency.key,
      hash: idempotency.hash,
      statusCode: 200,
      responseBody: response,
    });

    return response;
  });

  fastify.post('/workout-sessions/:id/finish', secure, async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const userId = request.authUser.id;
    const route = 'POST:/workout-sessions/:id/finish';
    const idempotency = await handleIdempotency(request, reply, userId, route);
    if (idempotency.replayed) return;

    const session = await fastify.prisma.workoutSession.findFirst({
      where: { id: params.id, userId, deletedAt: null },
      include: {
        exercises: {
          include: {
            sets: true,
          },
        },
      },
    });

    if (!session) return reply.code(404).send({ error: 'Workout session not found' });
    if (session.status !== 'ACTIVE') return reply.code(409).send({ error: 'Session already finalized' });

    const completedSets = session.exercises.flatMap((ex) => ex.sets.filter((s) => s.completed));
    const totalVolume = completedSets.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0);

    const updated = await fastify.prisma.workoutSession.update({
      where: { id: params.id },
      data: {
        status: 'COMPLETED',
        endedAt: new Date(),
        totalSets: completedSets.length,
        totalVolume,
      },
    });

    const prs = await detectAndPersistPRs({ prisma: fastify.prisma, userId, sessionId: params.id });

    const response = {
      id: updated.id,
      status: updated.status,
      endedAt: updated.endedAt?.toISOString(),
      totalSets: updated.totalSets,
      totalVolume: updated.totalVolume,
      newPRs: prs,
    };

    await persistIdempotencyResponse({
      request,
      userId,
      route,
      key: idempotency.key,
      hash: idempotency.hash,
      statusCode: 200,
      responseBody: response,
    });

    return response;
  });

  fastify.post('/workout-sessions/:id/discard', secure, async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const userId = request.authUser.id;
    const route = 'POST:/workout-sessions/:id/discard';
    const idempotency = await handleIdempotency(request, reply, userId, route);
    if (idempotency.replayed) return;

    const updated = await fastify.prisma.workoutSession.updateMany({
      where: { id: params.id, userId, deletedAt: null },
      data: {
        status: 'DISCARDED',
        endedAt: new Date(),
        deletedAt: new Date(),
      },
    });

    if (updated.count === 0) return reply.code(404).send({ error: 'Workout session not found' });

    const response = { status: 'DISCARDED' };

    await persistIdempotencyResponse({
      request,
      userId,
      route,
      key: idempotency.key,
      hash: idempotency.hash,
      statusCode: 200,
      responseBody: response,
    });

    return response;
  });

  fastify.get('/workout-sessions', secure, async (request) => {
    const query = listQuerySchema.parse(request.query);

    const sessions = await fastify.prisma.workoutSession.findMany({
      where: {
        userId: request.authUser.id,
        deletedAt: null,
      },
      include: {
        exercises: {
          orderBy: { orderIndex: 'asc' },
          include: {
            exercise: true,
            sets: { orderBy: { orderIndex: 'asc' } },
          },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: query.limit,
    });

    return sessions.map(mapSessionForList);
  });
};
