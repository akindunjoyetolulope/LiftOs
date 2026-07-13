import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { env } from './config/env.js';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';
import { openApiPlugin } from './plugins/openapi.js';
import { authPlugin } from './plugins/auth.js';
import { authRoutes } from './modules/auth/routes.js';
import { meRoutes } from './modules/me/routes.js';
import { onboardingRoutes } from './modules/onboarding/routes.js';
import { trainingPlanRoutes } from './modules/training-plan/routes.js';
import { exerciseRoutes } from './modules/exercises/routes.js';
import { routineRoutes } from './modules/routines/routes.js';
import { workoutSessionRoutes } from './modules/workout-sessions/routes.js';
import { analyticsRoutes } from './modules/analytics/routes.js';
import { prRoutes } from './modules/prs/routes.js';
import { webhookRoutes } from './modules/webhooks/routes.js';

export async function buildApp() {
  const app = Fastify({ logger: true });

  await app.register(cors, { origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN });
  await app.register(redisPlugin);
  await app.register(rateLimit, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
    ...(app.redis ? { redis: app.redis } : {}),
  });
  await app.register(prismaPlugin);
  await app.register(openApiPlugin);
  await app.register(authPlugin);

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: 'Validation failed',
        details: error.issues,
      });
    }

    const err = error as Error & { statusCode?: number };
    const statusCode = err.statusCode ?? 500;
    if (statusCode >= 500) {
      app.log.error(error);
    }

    return reply.code(statusCode).send({ error: err.message || 'Internal server error' });
  });

  app.get('/', async () => ({
    service: 'LiftOS API',
    version: '1.0.0',
    status: 'ok',
    docs: '/docs',
    health: '/health',
    apiBase: '/v1',
  }));

  app.get('/health', async () => ({ ok: true }));

  await app.register(async (v1) => {
    await v1.register(authRoutes);
    await v1.register(meRoutes);
    await v1.register(onboardingRoutes);
    await v1.register(trainingPlanRoutes);
    await v1.register(exerciseRoutes);
    await v1.register(routineRoutes);
    await v1.register(workoutSessionRoutes);
    await v1.register(analyticsRoutes);
    await v1.register(prRoutes);
    await v1.register(webhookRoutes);
  }, { prefix: '/v1' });

  return app;
}
