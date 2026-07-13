import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { hasActiveEntitlement } from '../../utils/entitlement.js';

const patchMeSchema = z.object({
  name: z.string().min(2).max(80).optional(),
});

export const meRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/me', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.authUser.id },
      include: { onboardingProfile: true },
    });
    if (!user) return reply.code(404).send({ error: 'User not found' });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      hasCompletedOnboarding: user.hasCompletedOnboarding,
      onboarding: user.onboardingProfile
        ? {
            goal: user.onboardingProfile.goal,
            experience: user.onboardingProfile.experience,
            equipment: user.onboardingProfile.equipment,
            frequency: user.onboardingProfile.frequency,
            injuries: user.onboardingProfile.injuries,
            weakMuscles: user.onboardingProfile.weakMuscles,
          }
        : null,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  });

  fastify.patch('/me', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const input = patchMeSchema.parse(request.body);
    const updated = await fastify.prisma.user.update({
      where: { id: request.authUser.id },
      data: { name: input.name },
    });

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      hasCompletedOnboarding: updated.hasCompletedOnboarding,
      updatedAt: updated.updatedAt.toISOString(),
    };
  });

  fastify.get('/me/entitlement', { preHandler: [fastify.authenticate] }, async (request) => {
    const subscription = await fastify.prisma.subscription.findFirst({
      where: { userId: request.authUser.id },
      orderBy: { updatedAt: 'desc' },
    });

    const active = hasActiveEntitlement(subscription);

    return {
      active,
      subscription: subscription
        ? {
            provider: subscription.provider,
            planCode: subscription.planCode,
            status: subscription.status,
            trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
            expiresAt: subscription.expiresAt?.toISOString() ?? null,
          }
        : null,
    };
  });
};
