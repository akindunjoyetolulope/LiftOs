import type { FastifyReply, FastifyRequest } from 'fastify';
import { hasActiveEntitlement } from '../utils/entitlement.js';

export async function requireEntitlement(request: FastifyRequest, reply: FastifyReply) {
  const userId = (request as any).authUser?.id as string | undefined;
  if (!userId) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }

  const subscription = await request.server.prisma.subscription.findFirst({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  });

  if (!hasActiveEntitlement(subscription)) {
    return reply.code(403).send({ error: 'Premium entitlement required' });
  }
}
