import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';

export function requestHash(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body ?? {})).digest('hex');
}

export async function handleIdempotency(
  request: FastifyRequest,
  reply: FastifyReply,
  userId: string,
  route: string,
): Promise<{ replayed: true } | { replayed: false; key: string; hash: string }> {
  const key = request.headers['idempotency-key'];
  if (!key || Array.isArray(key)) {
    const err = new Error('Idempotency-Key header is required') as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const hash = requestHash(request.body);

  const existing = await request.server.prisma.idempotencyKey.findUnique({
    where: {
      userId_key_route: {
        userId,
        key,
        route,
      },
    },
  });

  if (existing) {
    if (existing.requestHash !== hash) {
      const err = new Error('Idempotency key already used with different payload') as Error & { statusCode?: number };
      err.statusCode = 409;
      throw err;
    }

    reply.code(existing.statusCode).send(existing.responseBody);
    return { replayed: true };
  }

  return { replayed: false, key, hash };
}

export async function persistIdempotencyResponse(params: {
  request: FastifyRequest;
  userId: string;
  route: string;
  key: string;
  hash: string;
  statusCode: number;
  responseBody: unknown;
}) {
  const { request, userId, route, key, hash, statusCode, responseBody } = params;
  await request.server.prisma.idempotencyKey.create({
    data: {
      userId,
      route,
      key,
      requestHash: hash,
      statusCode,
      responseBody: responseBody as any,
    },
  });
}
