import type { FastifyPluginAsync } from 'fastify';
import {
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
} from './schemas.js';
import { hashPassword, issueAuthTokens, rotateRefreshToken, verifyPassword } from './service.js';
import { sha256 } from '../../utils/crypto.js';

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/auth/register', { config: { rateLimit: { max: 15, timeWindow: '1 minute' } } }, async (request, reply) => {
    const input = registerSchema.parse(request.body);

    const existing = await fastify.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) {
      return reply.code(409).send({ error: 'Email already in use' });
    }

    const passwordHash = await hashPassword(input.password);
    const user = await fastify.prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash,
        authIdentities: {
          create: {
            provider: 'EMAIL',
            providerSubjectId: input.email.toLowerCase(),
          },
        },
      },
    });

    const tokens = await issueAuthTokens(fastify, {
      userId: user.id,
      email: user.email,
      deviceId: input.deviceId,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return reply.code(201).send({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        hasCompletedOnboarding: user.hasCompletedOnboarding,
      },
      ...tokens,
    });
  });

  fastify.post('/auth/login', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const user = await fastify.prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const tokens = await issueAuthTokens(fastify, {
      userId: user.id,
      email: user.email,
      deviceId: input.deviceId,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        hasCompletedOnboarding: user.hasCompletedOnboarding,
      },
      ...tokens,
    };
  });

  fastify.post('/auth/refresh', async (request, reply) => {
    const input = refreshSchema.parse(request.body);
    const tokens = await rotateRefreshToken(fastify, {
      rawRefreshToken: input.refreshToken,
      deviceId: input.deviceId,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    if (!tokens) {
      return reply.code(401).send({ error: 'Invalid refresh token' });
    }

    return tokens;
  });

  fastify.post('/auth/logout', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const input = logoutSchema.parse(request.body ?? {});
    const userId = request.authUser.id;

    if (input.revokeAll) {
      await fastify.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return reply.code(204).send();
    }

    if (input.refreshToken) {
      const tokenHash = sha256(input.refreshToken);
      await fastify.prisma.refreshToken.updateMany({
        where: { userId, tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return reply.code(204).send();
    }

    await fastify.prisma.refreshToken.updateMany({
      where: { id: request.authUser.sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return reply.code(204).send();
  });

  fastify.post('/auth/forgot-password', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (request) => {
    const input = forgotPasswordSchema.parse(request.body);
    request.log.info({ email: input.email }, 'Password reset requested');
    return { message: 'If an account exists, a reset link has been sent.' };
  });
};
