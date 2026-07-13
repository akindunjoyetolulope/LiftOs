import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { generatePlan } from '../../utils/plan-generator.js';

const onboardingSchema = z.object({
  goal: z.enum(['strength', 'hypertrophy', 'cut']),
  experience: z.enum(['beginner', 'intermediate', 'advanced']),
  equipment: z.enum(['full-gym', 'home-weights', 'bodyweight', 'minimal']),
  frequency: z.enum(['2-3', '4', '5', '6+']),
  injuries: z.array(z.string()).default([]),
  weakMuscles: z.array(z.string()).max(3).default([]),
});

const goalMap = { strength: 'STRENGTH', hypertrophy: 'HYPERTROPHY', cut: 'CUT' } as const;
const expMap = { beginner: 'BEGINNER', intermediate: 'INTERMEDIATE', advanced: 'ADVANCED' } as const;
const equipMap = {
  'full-gym': 'FULL_GYM',
  'home-weights': 'HOME_WEIGHTS',
  bodyweight: 'BODYWEIGHT',
  minimal: 'MINIMAL',
} as const;
const freqMap = { '2-3': 'TWO_TO_THREE', '4': 'FOUR', '5': 'FIVE', '6+': 'SIX_PLUS' } as const;

export const onboardingRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.put('/onboarding', { preHandler: [fastify.authenticate] }, async (request) => {
    const input = onboardingSchema.parse(request.body);

    const profile = await fastify.prisma.onboardingProfile.upsert({
      where: { userId: request.authUser.id },
      update: {
        goal: goalMap[input.goal],
        experience: expMap[input.experience],
        equipment: equipMap[input.equipment],
        frequency: freqMap[input.frequency],
        injuries: input.injuries,
        weakMuscles: input.weakMuscles,
      },
      create: {
        userId: request.authUser.id,
        goal: goalMap[input.goal],
        experience: expMap[input.experience],
        equipment: equipMap[input.equipment],
        frequency: freqMap[input.frequency],
        injuries: input.injuries,
        weakMuscles: input.weakMuscles,
      },
    });

    await fastify.prisma.user.update({
      where: { id: request.authUser.id },
      data: { hasCompletedOnboarding: true },
    });

    return {
      id: profile.id,
      goal: input.goal,
      experience: input.experience,
      equipment: input.equipment,
      frequency: input.frequency,
      injuries: profile.injuries,
      weakMuscles: profile.weakMuscles,
    };
  });

  fastify.post('/onboarding/generate-plan', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const profile = await fastify.prisma.onboardingProfile.findUnique({ where: { userId: request.authUser.id } });
    if (!profile) return reply.code(400).send({ error: 'Onboarding profile required' });

    const days = generatePlan({
      goal: profile.goal,
      experience: profile.experience,
      equipment: profile.equipment,
      frequency: profile.frequency,
      weakMuscles: profile.weakMuscles,
    });

    await fastify.prisma.trainingPlan.updateMany({
      where: { userId: request.authUser.id, isCurrent: true },
      data: { isCurrent: false },
    });

    const created = await fastify.prisma.trainingPlan.create({
      data: {
        userId: request.authUser.id,
        goal: profile.goal,
        name: 'LiftOS Auto Plan',
        isCurrent: true,
        days: {
          create: days.map((day, index) => ({
            dayIndex: index,
            title: day.title,
            muscleFocus: day.muscleFocus,
            exercises: day.exercises as any,
          })),
        },
      },
      include: { days: { orderBy: { dayIndex: 'asc' } } },
    });

    return {
      id: created.id,
      name: created.name,
      days: created.days,
    };
  });
};
