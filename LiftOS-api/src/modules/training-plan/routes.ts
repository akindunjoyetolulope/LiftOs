import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireEntitlement } from '../../middleware/entitlement.js';

const planExerciseSchema = z.object({
  exerciseId: z.string().min(1),
  targetSets: z.number().int().min(1),
});
const dayParamsSchema = z.object({ dayId: z.string().min(1) });

export const trainingPlanRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/training-plan/current', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const plan = await fastify.prisma.trainingPlan.findFirst({
      where: { userId: request.authUser.id, isCurrent: true },
      include: { days: { orderBy: { dayIndex: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });

    if (!plan) return reply.code(404).send({ error: 'No active training plan' });

    return {
      id: plan.id,
      name: plan.name,
      goal: plan.goal,
      createdAt: plan.createdAt.toISOString(),
      days: plan.days,
    };
  });

  fastify.post(
    '/training-plan/current/add-to-routines',
    { preHandler: [fastify.authenticate, requireEntitlement] },
    async (request, reply) => {
      const plan = await fastify.prisma.trainingPlan.findFirst({
        where: { userId: request.authUser.id, isCurrent: true },
        include: { days: { orderBy: { dayIndex: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      });

      if (!plan) return reply.code(404).send({ error: 'No active training plan' });

      const days = plan.days
        .map((day) => {
          const parsed = z.array(planExerciseSchema).safeParse(day.exercises);
          if (!parsed.success || parsed.data.length === 0) return null;
          return {
            title: day.title,
            exercises: parsed.data,
          };
        })
        .filter((day): day is { title: string; exercises: Array<z.infer<typeof planExerciseSchema>> } => day !== null);

      if (days.length === 0) {
        return reply.code(400).send({ error: 'Training plan has no valid exercises to import' });
      }

      const exerciseIds = Array.from(
        new Set(days.flatMap((day) => day.exercises.map((exercise) => exercise.exerciseId)))
      );
      const existingExercises = await fastify.prisma.exercise.findMany({
        where: { id: { in: exerciseIds } },
        select: { id: true },
      });
      const existingExerciseIdSet = new Set(existingExercises.map((exercise) => exercise.id));

      const imported = await fastify.prisma.$transaction(async (tx) => {
        const created = [];
        for (const day of days) {
          const validExercises = day.exercises.filter((exercise) => existingExerciseIdSet.has(exercise.exerciseId));
          if (validExercises.length === 0) continue;

          const routine = await tx.routine.create({
            data: {
              userId: request.authUser.id,
              name: `${plan.name} • ${day.title}`,
              exercises: {
                create: validExercises.map((exercise, exerciseIndex) => ({
                  orderIndex: exerciseIndex,
                  exerciseId: exercise.exerciseId,
                  sets: {
                    create: Array.from({ length: exercise.targetSets }, (_, setIndex) => ({
                      orderIndex: setIndex,
                      isWarmup: false,
                    })),
                  },
                })),
              },
            },
            select: { id: true, name: true },
          });
          created.push(routine);
        }
        return created;
      });

      return reply.code(201).send({
        importedCount: imported.length,
        routines: imported,
      });
    }
  );

  fastify.post(
    '/training-plan/current/days/:dayId/add-to-routine',
    { preHandler: [fastify.authenticate, requireEntitlement] },
    async (request, reply) => {
      const { dayId } = dayParamsSchema.parse(request.params);

      const plan = await fastify.prisma.trainingPlan.findFirst({
        where: { userId: request.authUser.id, isCurrent: true },
        include: {
          days: {
            where: { id: dayId },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const day = plan?.days?.[0];
      if (!plan || !day) return reply.code(404).send({ error: 'Suggested day not found in current plan' });

      const parsed = z.array(planExerciseSchema).safeParse(day.exercises);
      if (!parsed.success || parsed.data.length === 0) {
        return reply.code(400).send({ error: 'Suggested day has no valid exercises' });
      }

      const exerciseIds = Array.from(new Set(parsed.data.map((exercise) => exercise.exerciseId)));
      const existingExercises = await fastify.prisma.exercise.findMany({
        where: { id: { in: exerciseIds } },
        select: { id: true },
      });
      const existingExerciseIdSet = new Set(existingExercises.map((exercise) => exercise.id));
      const validExercises = parsed.data.filter((exercise) => existingExerciseIdSet.has(exercise.exerciseId));

      if (validExercises.length === 0) {
        return reply.code(400).send({ error: 'No importable exercises found for this suggestion' });
      }

      const createdRoutine = await fastify.prisma.$transaction(async (tx) => {
        const routine = await tx.routine.create({
          data: {
            userId: request.authUser.id,
            name: day.title,
            exercises: {
              create: validExercises.map((exercise, exerciseIndex) => ({
                orderIndex: exerciseIndex,
                exerciseId: exercise.exerciseId,
                sets: {
                  create: Array.from({ length: exercise.targetSets }, (_, setIndex) => ({
                    orderIndex: setIndex,
                    isWarmup: false,
                  })),
                },
              })),
            },
          },
          select: { id: true, name: true },
        });

        await tx.trainingPlanDay.delete({
          where: { id: dayId },
        });

        return routine;
      });

      return reply.code(201).send(createdRoutine);
    }
  );

  fastify.post('/training-plan/current/days/:dayId/dismiss', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { dayId } = dayParamsSchema.parse(request.params);

    const plan = await fastify.prisma.trainingPlan.findFirst({
      where: { userId: request.authUser.id, isCurrent: true },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!plan) return reply.code(404).send({ error: 'No active training plan' });

    const deleted = await fastify.prisma.trainingPlanDay.deleteMany({
      where: {
        id: dayId,
        trainingPlanId: plan.id,
      },
    });

    if (deleted.count === 0) {
      return reply.code(404).send({ error: 'Suggested day not found in current plan' });
    }

    return reply.code(204).send();
  });
};
