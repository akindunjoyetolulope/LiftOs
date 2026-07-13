import type { FastifyPluginAsync } from 'fastify';
import { requireEntitlement } from '../../middleware/entitlement.js';

export const prRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/prs', { preHandler: [fastify.authenticate, requireEntitlement] }, async (request) => {
    const rows = await fastify.prisma.personalRecord.findMany({
      where: { userId: request.authUser.id },
      include: { exercise: true },
      orderBy: [{ achievedAt: 'desc' }],
    });

    return rows.map((row) => ({
      id: row.id,
      exerciseId: row.exerciseId,
      exerciseName: row.exercise.name,
      metricType: row.metricType,
      value: Number(row.value.toFixed(2)),
      achievedAt: row.achievedAt.toISOString(),
      sessionId: row.sessionId,
    }));
  });
};
