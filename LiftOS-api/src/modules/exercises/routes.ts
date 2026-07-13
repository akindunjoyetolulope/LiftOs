import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

const createCustomSchema = z.object({
  name: z.string().min(2).max(80),
  primaryMuscle: z.string().min(2).max(40),
  category: z.enum(['compound', 'isolation']),
});
const customExerciseParamsSchema = z.object({
  id: z.string().startsWith('custom-'),
});
const updateCustomSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  primaryMuscle: z.string().min(2).max(40).optional(),
  category: z.enum(['compound', 'isolation']).optional(),
});

export const exerciseRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/exercises', { preHandler: [fastify.authenticate] }, async (request) => {
    const [global, custom] = await Promise.all([
      fastify.prisma.exercise.findMany({
        where: {
          id: {
            not: {
              startsWith: 'custom-',
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
      fastify.prisma.userExercise.findMany({ where: { userId: request.authUser.id }, orderBy: { name: 'asc' } }),
    ]);

    return {
      global: global.map((exercise) => ({
        ...exercise,
        category: exercise.category.toLowerCase(),
      })),
      custom: custom.map((exercise) => ({
        ...exercise,
        category: exercise.category.toLowerCase(),
      })),
    };
  });

  fastify.post('/exercises/custom', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const input = createCustomSchema.parse(request.body);
    const category = input.category.toUpperCase() as 'COMPOUND' | 'ISOLATION';
    const id = `custom-${randomUUID()}`;

    const created = await fastify.prisma.$transaction(async (tx) => {
      await tx.exercise.create({
        data: {
          id,
          name: input.name,
          primaryMuscle: input.primaryMuscle,
          category,
        },
      });

      return tx.userExercise.create({
        data: {
          id,
          userId: request.authUser.id,
          name: input.name,
          primaryMuscle: input.primaryMuscle,
          category,
        },
      });
    });

    return reply.code(201).send({
      ...created,
      category: created.category.toLowerCase(),
    });
  });

  fastify.patch('/exercises/custom/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = customExerciseParamsSchema.parse(request.params);
    const input = updateCustomSchema.parse(request.body);

    const owned = await fastify.prisma.userExercise.findFirst({
      where: { id, userId: request.authUser.id },
      select: { id: true },
    });
    if (!owned) return reply.code(404).send({ error: 'Custom exercise not found' });

    const category = input.category
      ? (input.category.toUpperCase() as 'COMPOUND' | 'ISOLATION')
      : undefined;

    const updated = await fastify.prisma.$transaction(async (tx) => {
      await tx.exercise.update({
        where: { id },
        data: {
          name: input.name,
          primaryMuscle: input.primaryMuscle,
          category,
        },
      });

      return tx.userExercise.update({
        where: { id },
        data: {
          name: input.name,
          primaryMuscle: input.primaryMuscle,
          category,
        },
      });
    });

    return {
      ...updated,
      category: updated.category.toLowerCase(),
    };
  });

  fastify.delete('/exercises/custom/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = customExerciseParamsSchema.parse(request.params);

    const owned = await fastify.prisma.userExercise.findFirst({
      where: { id, userId: request.authUser.id },
      select: { id: true },
    });
    if (!owned) return reply.code(404).send({ error: 'Custom exercise not found' });

    const [routineRefCount, sessionRefCount, prRefCount] = await Promise.all([
      fastify.prisma.routineExercise.count({ where: { exerciseId: id } }),
      fastify.prisma.sessionExercise.count({ where: { exerciseId: id } }),
      fastify.prisma.personalRecord.count({ where: { exerciseId: id } }),
    ]);

    if (routineRefCount > 0 || sessionRefCount > 0 || prRefCount > 0) {
      return reply
        .code(409)
        .send({ error: 'Cannot delete custom exercise because it is used in routines or workout history' });
    }

    await fastify.prisma.$transaction(async (tx) => {
      await tx.userExercise.delete({ where: { id } });
      await tx.exercise.delete({ where: { id } });
    });

    return reply.code(204).send();
  });
};
