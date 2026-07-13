import argon2 from 'argon2';
import type { FastifyInstance } from 'fastify';
import { sha256 } from '../../utils/crypto.js';
import { generateOpaqueToken, refreshExpiryDate } from '../../utils/tokens.js';
import { env } from '../../config/env.js';

export async function issueAuthTokens(fastify: FastifyInstance, params: {
  userId: string;
  email: string;
  deviceId?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const rawRefreshToken = generateOpaqueToken();
  const tokenHash = sha256(rawRefreshToken);
  const refreshToken = await fastify.prisma.refreshToken.create({
    data: {
      userId: params.userId,
      tokenHash,
      deviceId: params.deviceId,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      expiresAt: refreshExpiryDate(),
    },
  });

  const accessToken = fastify.jwt.sign(
    { sub: params.userId, email: params.email, sessionId: refreshToken.id },
    { expiresIn: env.JWT_ACCESS_TTL }
  );

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    tokenType: 'Bearer',
    expiresIn: env.JWT_ACCESS_TTL,
  };
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function rotateRefreshToken(fastify: FastifyInstance, params: {
  rawRefreshToken: string;
  deviceId?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const tokenHash = sha256(params.rawRefreshToken);
  const stored = await fastify.prisma.refreshToken.findFirst({
    where: {
      tokenHash,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: { user: true },
  });

  if (!stored) return null;

  const newRaw = generateOpaqueToken();
  const newHash = sha256(newRaw);

  const replacement = await fastify.prisma.refreshToken.create({
    data: {
      userId: stored.userId,
      tokenHash: newHash,
      deviceId: params.deviceId ?? stored.deviceId ?? undefined,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      expiresAt: refreshExpiryDate(),
    },
  });

  await fastify.prisma.refreshToken.update({
    where: { id: stored.id },
    data: {
      revokedAt: new Date(),
      replacedById: replacement.id,
    },
  });

  const accessToken = fastify.jwt.sign(
    { sub: stored.user.id, email: stored.user.email, sessionId: replacement.id },
    { expiresIn: env.JWT_ACCESS_TTL }
  );

  return {
    accessToken,
    refreshToken: newRaw,
    tokenType: 'Bearer',
    expiresIn: env.JWT_ACCESS_TTL,
  };
}
