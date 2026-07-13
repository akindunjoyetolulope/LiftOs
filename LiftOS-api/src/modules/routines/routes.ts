import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { requireEntitlement } from '../../middleware/entitlement.js';

const routineSetSchema = z.object({ isWarmup: z.boolean() });
const routineExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  sets: z.array(routineSetSchema).min(1),
});
const createRoutineSchema = z.object({
  name: z.string().min(1).max(80),
  exercises: z.array(routineExerciseSchema).min(1),
});
const updateRoutineSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  exercises: z.array(routineExerciseSchema).min(1).optional(),
});
const routineIdParamsSchema = z.object({ id: z.string().min(1) });
const shareTokenParamsSchema = z.object({ token: z.string().min(1) });

function mapRoutine(routine: any) {
  return {
    id: routine.id,
    name: routine.name,
    createdAt: routine.createdAt.toISOString(),
    exercises: routine.exercises.map((re: any) => ({
      exercise: {
        id: re.exercise.id,
        name: re.exercise.name,
        primaryMuscle: re.exercise.primaryMuscle,
        category: re.exercise.category.toLowerCase(),
      },
      sets: re.sets.map((s: any) => ({ isWarmup: s.isWarmup })),
    })),
  };
}

export const routineRoutes: FastifyPluginAsync = async (fastify) => {
  const secure = { preHandler: [fastify.authenticate, requireEntitlement] as any[] };
  const importSecure = { preHandler: [fastify.authenticate, requireEntitlement] as any[] };

  async function resolveSharedRoutine(token: string) {
    let payload: any;
    try {
      payload = await fastify.jwt.verify<any>(token);
    } catch {
      return null;
    }

    if (!payload || payload.type !== 'routine_share' || typeof payload.routineId !== 'string' || typeof payload.ownerId !== 'string') {
      return null;
    }

    const routine = await fastify.prisma.routine.findFirst({
      where: {
        id: payload.routineId,
        userId: payload.ownerId,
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
    });

    if (!routine) return null;
    return { payload, routine };
  }

  fastify.get('/routines', secure, async (request) => {
    const routines = await fastify.prisma.routine.findMany({
      where: { userId: request.authUser.id, deletedAt: null },
      orderBy: { createdAt: 'desc' },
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

    return routines.map(mapRoutine);
  });

  fastify.post('/routines', secure, async (request, reply) => {
    const input = createRoutineSchema.parse(request.body);

    const created = await fastify.prisma.routine.create({
      data: {
        userId: request.authUser.id,
        name: input.name,
        exercises: {
          create: input.exercises.map((exercise, idx) => ({
            orderIndex: idx,
            exerciseId: exercise.exerciseId,
            sets: {
              create: exercise.sets.map((set, setIdx) => ({
                orderIndex: setIdx,
                isWarmup: set.isWarmup,
              })),
            },
          })),
        },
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
    });

    return reply.code(201).send(mapRoutine(created));
  });

  fastify.patch('/routines/:id', secure, async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);
    const input = updateRoutineSchema.parse(request.body);

    const existing = await fastify.prisma.routine.findFirst({
      where: { id: params.id, userId: request.authUser.id, deletedAt: null },
    });
    if (!existing) return reply.code(404).send({ error: 'Routine not found' });

    if (input.exercises) {
      await fastify.prisma.routineExercise.deleteMany({ where: { routineId: params.id } });
    }

    const updated = await fastify.prisma.routine.update({
      where: { id: params.id },
      data: {
        name: input.name,
        exercises: input.exercises
          ? {
              create: input.exercises.map((exercise, idx) => ({
                orderIndex: idx,
                exerciseId: exercise.exerciseId,
                sets: {
                  create: exercise.sets.map((set, setIdx) => ({
                    orderIndex: setIdx,
                    isWarmup: set.isWarmup,
                  })),
                },
              })),
            }
          : undefined,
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
    });

    return mapRoutine(updated);
  });

  fastify.delete('/routines/:id', secure, async (request, reply) => {
    const params = z.object({ id: z.string() }).parse(request.params);

    const updated = await fastify.prisma.routine.updateMany({
      where: { id: params.id, userId: request.authUser.id, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (updated.count === 0) return reply.code(404).send({ error: 'Routine not found' });
    return reply.code(204).send();
  });

  fastify.post('/routines/:id/share', secure, async (request, reply) => {
    const { id } = routineIdParamsSchema.parse(request.params);

    const routine = await fastify.prisma.routine.findFirst({
      where: {
        id,
        userId: request.authUser.id,
        deletedAt: null,
      },
      select: { id: true, name: true },
    });
    if (!routine) return reply.code(404).send({ error: 'Routine not found' });

    const token = fastify.jwt.sign(
      {
        type: 'routine_share',
        routineId: routine.id,
        ownerId: request.authUser.id,
      } as any,
      { expiresIn: '30d' }
    );

    const deepLink = `liftos://routine-share/${token}`;

    return reply.code(201).send({
      token,
      deepLink,
      message: `Try this LiftOS routine: ${routine.name}\n${deepLink}`,
    });
  });

  fastify.get('/routine-shares/:token', async (request, reply) => {
    const { token } = shareTokenParamsSchema.parse(request.params);
    const shared = await resolveSharedRoutine(token);
    if (!shared) return reply.code(404).send({ error: 'Shared routine not found or expired' });

    return {
      routine: mapRoutine(shared.routine),
      sharedByUserId: shared.payload.ownerId,
    };
  });

  fastify.post('/routine-shares/:token/import', importSecure, async (request, reply) => {
    const { token } = shareTokenParamsSchema.parse(request.params);
    const shared = await resolveSharedRoutine(token);
    if (!shared) return reply.code(404).send({ error: 'Shared routine not found or expired' });
    if (shared.payload.ownerId === request.authUser.id) {
      return reply.code(400).send({ error: 'Cannot import your own routine' });
    }

    const imported = await fastify.prisma.$transaction(async (tx) => {
      const sourceCustomExerciseIds = Array.from(
        new Set(
          shared.routine.exercises
            .map((exercise) => exercise.exerciseId)
            .filter((exerciseId) => exerciseId.startsWith('custom-'))
        )
      );

      const remappedCustomIds = new Map<string, string>();
      if (sourceCustomExerciseIds.length > 0) {
        const sourceCustomExercises = await tx.exercise.findMany({
          where: { id: { in: sourceCustomExerciseIds } },
          select: {
            id: true,
            name: true,
            primaryMuscle: true,
            category: true,
          },
        });

        for (const source of sourceCustomExercises) {
          const newExerciseId = `custom-${randomUUID()}`;
          remappedCustomIds.set(source.id, newExerciseId);

          await tx.exercise.create({
            data: {
              id: newExerciseId,
              name: source.name,
              primaryMuscle: source.primaryMuscle,
              category: source.category,
            },
          });

          await tx.userExercise.create({
            data: {
              id: newExerciseId,
              userId: request.authUser.id,
              name: source.name,
              primaryMuscle: source.primaryMuscle,
              category: source.category,
            },
          });
        }
      }

      return tx.routine.create({
        data: {
          userId: request.authUser.id,
          name: `${shared.routine.name} (Imported)`,
          exercises: {
            create: shared.routine.exercises.map((exercise, exerciseIndex) => ({
              orderIndex: exerciseIndex,
              exerciseId: remappedCustomIds.get(exercise.exerciseId) ?? exercise.exerciseId,
              sets: {
                create: exercise.sets.map((set, setIndex) => ({
                  orderIndex: setIndex,
                  isWarmup: set.isWarmup,
                })),
              },
            })),
          },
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
      });
    });

    return reply.code(201).send(mapRoutine(imported));
  });
};
