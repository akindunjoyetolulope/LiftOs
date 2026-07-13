import type { PrismaClient } from '@prisma/client';

export async function detectAndPersistPRs(params: {
  prisma: PrismaClient;
  userId: string;
  sessionId: string;
}) {
  const { prisma, userId, sessionId } = params;

  const session = await prisma.workoutSession.findUnique({
    where: { id: sessionId },
    include: {
      exercises: {
        include: {
          sets: true,
        },
      },
    },
  });

  if (!session) return [];

  const created: Array<{ exerciseId: string; metricType: 'TOP_WEIGHT' | 'TOP_REPS' | 'ESTIMATED_1RM'; value: number }> = [];

  for (const exercise of session.exercises) {
    const completedSets = exercise.sets.filter((s) => s.completed && !s.isWarmup && s.weight != null && s.reps != null);
    if (completedSets.length === 0) continue;

    const topWeight = Math.max(...completedSets.map((s) => s.weight ?? 0));
    const topReps = Math.max(...completedSets.map((s) => s.reps ?? 0));
    const estimated1rm = Math.max(
      ...completedSets.map((s) => {
        const weight = s.weight ?? 0;
        const reps = s.reps ?? 0;
        return weight * (1 + reps / 30);
      })
    );

    const metrics = [
      { type: 'TOP_WEIGHT' as const, value: topWeight },
      { type: 'TOP_REPS' as const, value: topReps },
      { type: 'ESTIMATED_1RM' as const, value: estimated1rm },
    ];

    for (const metric of metrics) {
      const best = await prisma.personalRecord.findFirst({
        where: { userId, exerciseId: exercise.exerciseId, metricType: metric.type },
        orderBy: { value: 'desc' },
      });

      if (!best || metric.value > best.value) {
        await prisma.personalRecord.create({
          data: {
            userId,
            exerciseId: exercise.exerciseId,
            metricType: metric.type,
            value: metric.value,
            achievedAt: session.endedAt ?? new Date(),
            sessionId,
          },
        });

        created.push({
          exerciseId: exercise.exerciseId,
          metricType: metric.type,
          value: metric.value,
        });
      }
    }
  }

  return created;
}
