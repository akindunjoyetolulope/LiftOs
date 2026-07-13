import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireEntitlement } from '../../middleware/entitlement.js';

const rangeSchema = z.object({ range: z.enum(['week', 'month', '3m', 'all']).default('month') });

function rangeStart(range: 'week' | 'month' | '3m' | 'all'): Date | null {
  const now = Date.now();
  if (range === 'all') return null;
  if (range === 'week') return new Date(now - 7 * 24 * 60 * 60 * 1000);
  if (range === 'month') return new Date(now - 30 * 24 * 60 * 60 * 1000);
  return new Date(now - 90 * 24 * 60 * 60 * 1000);
}

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dayDiffUTC(a: Date, b: Date): number {
  const aUtc = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
  const bUtc = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.round((aUtc - bUtc) / (24 * 60 * 60 * 1000));
}

function weekStartUTC(date: Date): Date {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay(); // 0 = Sunday, 1 = Monday, ...
  const diffToMonday = (day + 6) % 7;
  utc.setUTCDate(utc.getUTCDate() - diffToMonday);
  utc.setUTCHours(0, 0, 0, 0);
  return utc;
}

function targetPerWeekFromFrequency(frequency: string | null | undefined): number | null {
  if (!frequency) return null;
  if (frequency === 'TWO_TO_THREE') return 3;
  if (frequency === 'FOUR') return 4;
  if (frequency === 'FIVE') return 5;
  if (frequency === 'SIX_PLUS') return 6;
  return null;
}

export const analyticsRoutes: FastifyPluginAsync = async (fastify) => {
  const secure = { preHandler: [fastify.authenticate, requireEntitlement] as any[] };

  fastify.get('/analytics/overview', secure, async (request) => {
    const query = rangeSchema.parse(request.query);
    const start = rangeStart(query.range);

    const sessions = await fastify.prisma.workoutSession.findMany({
      where: {
        userId: request.authUser.id,
        deletedAt: null,
        status: 'COMPLETED',
        ...(start ? { startedAt: { gte: start } } : {}),
      },
    });

    const workouts = sessions.length;
    const totalVolume = sessions.reduce((sum, s) => sum + s.totalVolume, 0);
    const totalSets = sessions.reduce((sum, s) => sum + s.totalSets, 0);
    const totalMinutes = sessions.reduce((sum, s) => {
      if (!s.endedAt) return sum;
      return sum + Math.max(0, (s.endedAt.getTime() - s.startedAt.getTime()) / 60000);
    }, 0);

    return {
      range: query.range,
      workouts,
      totalVolume,
      totalSets,
      totalMinutes: Math.round(totalMinutes),
    };
  });

  fastify.get('/analytics/muscle-balance', secure, async (request) => {
    const rows = await fastify.prisma.sessionSet.findMany({
      where: {
        completed: true,
        sessionExercise: {
          workoutSession: {
            userId: request.authUser.id,
            status: 'COMPLETED',
            deletedAt: null,
          },
        },
      },
      include: {
        sessionExercise: {
          include: { exercise: true },
        },
      },
    });

    const byMuscle = new Map<string, number>();
    for (const row of rows) {
      const muscle = row.sessionExercise.exercise.primaryMuscle;
      const volume = (row.weight ?? 0) * (row.reps ?? 0);
      byMuscle.set(muscle, (byMuscle.get(muscle) ?? 0) + volume);
    }

    const max = Math.max(1, ...byMuscle.values());

    return [...byMuscle.entries()]
      .map(([muscle, volume]) => ({
        muscle,
        volume,
        percentageOfMax: Math.round((volume / max) * 100),
      }))
      .sort((a, b) => b.volume - a.volume);
  });

  fastify.get('/analytics/strength-growth', secure, async (request) => {
    const rows = await fastify.prisma.personalRecord.findMany({
      where: {
        userId: request.authUser.id,
        metricType: 'ESTIMATED_1RM',
      },
      include: { exercise: true },
      orderBy: { achievedAt: 'asc' },
    });

    const grouped = new Map<string, { exercise: string; first: number; latest: number }>();
    for (const row of rows) {
      const key = row.exerciseId;
      if (!grouped.has(key)) {
        grouped.set(key, {
          exercise: row.exercise.name,
          first: row.value,
          latest: row.value,
        });
      } else {
        const item = grouped.get(key)!;
        item.latest = row.value;
      }
    }

    return [...grouped.values()].map((item) => {
      const deltaPct = item.first > 0 ? ((item.latest - item.first) / item.first) * 100 : 0;
      return {
        exercise: item.exercise,
        start: Number(item.first.toFixed(2)),
        current: Number(item.latest.toFixed(2)),
        gainPercent: Number(deltaPct.toFixed(1)),
      };
    });
  });

  fastify.get('/analytics/streak', secure, async (request) => {
    const now = new Date();
    const startOfWeek = weekStartUTC(now);
    const [sessions, profile] = await Promise.all([
      fastify.prisma.workoutSession.findMany({
        where: {
          userId: request.authUser.id,
          status: 'COMPLETED',
          deletedAt: null,
        },
        select: {
          startedAt: true,
        },
        orderBy: {
          startedAt: 'desc',
        },
      }),
      fastify.prisma.onboardingProfile.findUnique({
        where: { userId: request.authUser.id },
        select: { frequency: true },
      }),
    ]);

    if (sessions.length === 0) {
      const targetPerWeek = targetPerWeekFromFrequency(profile?.frequency ?? null);
      return {
        currentStreak: 0,
        longestStreak: 0,
        lastWorkoutDate: null,
        activeToday: false,
        weeklyAdherence:
          targetPerWeek && targetPerWeek > 0
            ? {
                completedThisWeek: 0,
                targetPerWeek,
                ratio: 0,
              }
            : null,
      };
    }

    const uniqueKeys: string[] = [];
    const seen = new Set<string>();
    for (const session of sessions) {
      const key = toDayKey(session.startedAt);
      if (!seen.has(key)) {
        seen.add(key);
        uniqueKeys.push(key);
      }
    }

    const workoutDaysDesc = uniqueKeys.map((key) => new Date(`${key}T00:00:00.000Z`));

    let currentStreak = 1;
    for (let i = 1; i < workoutDaysDesc.length; i++) {
      if (dayDiffUTC(workoutDaysDesc[i - 1], workoutDaysDesc[i]) === 1) {
        currentStreak++;
      } else {
        break;
      }
    }

    let longestStreak = 1;
    let running = 1;
    for (let i = 1; i < workoutDaysDesc.length; i++) {
      if (dayDiffUTC(workoutDaysDesc[i - 1], workoutDaysDesc[i]) === 1) {
        running++;
        if (running > longestStreak) longestStreak = running;
      } else {
        running = 1;
      }
    }

    const today = now;
    const todayUtc = new Date(`${toDayKey(today)}T00:00:00.000Z`);
    const lastWorkoutDate = workoutDaysDesc[0];
    const daysSinceLastWorkout = dayDiffUTC(todayUtc, lastWorkoutDate);
    const activeToday = daysSinceLastWorkout === 0;
    if (daysSinceLastWorkout > 1) {
      currentStreak = 0;
    }

    const completedThisWeek = workoutDaysDesc.filter((day) => day >= startOfWeek).length;
    const targetPerWeek = targetPerWeekFromFrequency(profile?.frequency ?? null);

    return {
      currentStreak,
      longestStreak,
      lastWorkoutDate: lastWorkoutDate.toISOString(),
      activeToday,
      weeklyAdherence:
        targetPerWeek && targetPerWeek > 0
          ? {
              completedThisWeek,
              targetPerWeek,
              ratio: Number((completedThisWeek / targetPerWeek).toFixed(2)),
            }
          : null,
    };
  });
};
