import fp from 'fastify-plugin';
import { Redis } from 'ioredis';

declare module 'fastify' {
  interface FastifyInstance {
    redis: Redis | null;
  }
}

export const redisPlugin = fp(async (fastify) => {
  const url = process.env.REDIS_URL;
  if (!url) {
    fastify.decorate('redis', null);
    return;
  }

  const redis = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });

  // Prevent noisy unhandled EventEmitter errors when Redis is unavailable.
  redis.on('error', (error: unknown) => {
    fastify.log.warn({ err: error }, 'Redis error');
  });

  try {
    await redis.connect();
    fastify.decorate('redis', redis);
  } catch (error) {
    fastify.log.warn({ err: error }, 'Redis unavailable; continuing without Redis');
    redis.disconnect(false);
    fastify.decorate('redis', null);
  }

  fastify.addHook('onClose', async () => {
    if (redis.status === 'ready' || redis.status === 'connect') {
      await redis.quit();
    }
  });
});
