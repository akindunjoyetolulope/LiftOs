import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { safeEquals } from '../../utils/crypto.js';

const webhookSchema = z.object({
  userId: z.string(),
  providerSubscriptionId: z.string().optional(),
  providerCustomerId: z.string().optional(),
  planCode: z.string().default('pro-monthly'),
  status: z.enum(['INACTIVE', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED']),
  trialEndsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  canceledAt: z.string().datetime().optional(),
});

const revenueCatEventSchema = z
  .object({
    id: z.string().optional(),
    type: z.string(),
    app_user_id: z.string().optional(),
    product_id: z.string().optional(),
    entitlement_ids: z.array(z.string()).optional(),
    original_transaction_id: z.string().optional(),
    transaction_id: z.string().optional(),
    expiration_at_ms: z.number().optional(),
    purchased_at_ms: z.number().optional(),
    store: z.string().optional(),
    period_type: z.string().optional(),
  })
  .passthrough();

const revenueCatSchema = z
  .object({
    event: revenueCatEventSchema,
  })
  .passthrough();

async function applySubscription(
  fastify: any,
  payload: z.infer<typeof webhookSchema>,
  provider: 'POLAR' | 'APPLE' | 'GOOGLE'
) {
  const existing = payload.providerSubscriptionId
    ? await fastify.prisma.subscription.findFirst({
        where: {
          userId: payload.userId,
          provider,
          providerSubscriptionId: payload.providerSubscriptionId,
        },
      })
    : null;

  if (existing) {
    return fastify.prisma.subscription.update({
      where: { id: existing.id },
      data: {
        providerCustomerId: payload.providerCustomerId,
        planCode: payload.planCode,
        status: payload.status,
        trialEndsAt: payload.trialEndsAt ? new Date(payload.trialEndsAt) : null,
        expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : null,
        canceledAt: payload.canceledAt ? new Date(payload.canceledAt) : null,
      },
    });
  }

  return fastify.prisma.subscription.create({
    data: {
      userId: payload.userId,
      provider,
      providerSubscriptionId: payload.providerSubscriptionId,
      providerCustomerId: payload.providerCustomerId,
      planCode: payload.planCode,
      status: payload.status,
      trialEndsAt: payload.trialEndsAt ? new Date(payload.trialEndsAt) : null,
      expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : null,
      canceledAt: payload.canceledAt ? new Date(payload.canceledAt) : null,
    },
  });
}

function verifySecret(headerValue: string | undefined, secret: string): boolean {
  if (!headerValue) return false;
  return safeEquals(headerValue, secret);
}

function parseRevenueCatStatus(eventType: string): 'INACTIVE' | 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' {
  const upper = eventType.toUpperCase();
  if (upper === 'BILLING_ISSUE') return 'PAST_DUE';
  if (upper === 'CANCELLATION' || upper === 'EXPIRATION') return 'CANCELED';
  if (upper === 'INITIAL_PURCHASE' || upper === 'RENEWAL' || upper === 'UNCANCELLATION') return 'ACTIVE';
  return 'INACTIVE';
}

function providerFromRevenueCatStore(store?: string): 'APPLE' | 'GOOGLE' {
  const value = (store ?? '').toUpperCase();
  if (value.includes('PLAY') || value.includes('GOOGLE')) return 'GOOGLE';
  return 'APPLE';
}

function toIsoOrUndefined(ms?: number): string | undefined {
  if (!ms || Number.isNaN(ms)) return undefined;
  return new Date(ms).toISOString();
}

function normalizeAuthHeader(header?: string): string | null {
  if (!header) return null;
  const trimmed = header.trim();
  const bearerPrefix = /^bearer\s+/i;
  return trimmed.replace(bearerPrefix, '');
}

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/webhooks/polar', async (request, reply) => {
    const signature = request.headers['x-webhook-secret'];
    if (typeof signature !== 'string' || !verifySecret(signature, env.POLAR_WEBHOOK_SECRET)) {
      return reply.code(401).send({ error: 'Invalid signature' });
    }

    const payload = webhookSchema.parse(request.body);
    const result = await applySubscription(fastify, payload, 'POLAR');
    return { received: true, subscriptionId: result.id };
  });

  fastify.post('/webhooks/apple', async (request, reply) => {
    const signature = request.headers['x-webhook-secret'];
    if (typeof signature !== 'string' || !verifySecret(signature, env.APPLE_WEBHOOK_SECRET)) {
      return reply.code(401).send({ error: 'Invalid signature' });
    }

    const payload = webhookSchema.parse(request.body);
    const result = await applySubscription(fastify, payload, 'APPLE');
    return { received: true, subscriptionId: result.id };
  });

  fastify.post('/webhooks/google', async (request, reply) => {
    const signature = request.headers['x-webhook-secret'];
    if (typeof signature !== 'string' || !verifySecret(signature, env.GOOGLE_WEBHOOK_SECRET)) {
      return reply.code(401).send({ error: 'Invalid signature' });
    }

    const payload = webhookSchema.parse(request.body);
    const result = await applySubscription(fastify, payload, 'GOOGLE');
    return { received: true, subscriptionId: result.id };
  });

  fastify.post('/webhooks/revenuecat', async (request, reply) => {
    const headerSecret = normalizeAuthHeader(
      typeof request.headers.authorization === 'string' ? request.headers.authorization : undefined
    );
    const xSecret = typeof request.headers['x-webhook-secret'] === 'string' ? request.headers['x-webhook-secret'] : undefined;
    const valid =
      (headerSecret && verifySecret(headerSecret, env.REVENUECAT_WEBHOOK_SECRET)) ||
      (xSecret && verifySecret(xSecret, env.REVENUECAT_WEBHOOK_SECRET));

    if (!valid) {
      return reply.code(401).send({ error: 'Invalid signature' });
    }

    const parsed = revenueCatSchema.parse(request.body);
    const event = parsed.event;
    const userId = event.app_user_id;
    if (!userId) {
      return reply.code(400).send({ error: 'Missing app_user_id' });
    }

    const status = parseRevenueCatStatus(event.type);
    const result = await applySubscription(
      fastify,
      {
        userId,
        providerSubscriptionId: event.original_transaction_id ?? event.transaction_id,
        providerCustomerId: userId,
        planCode: event.product_id ?? 'pro',
        status,
        trialEndsAt: event.period_type?.toUpperCase() === 'TRIAL' ? toIsoOrUndefined(event.expiration_at_ms) : undefined,
        expiresAt: toIsoOrUndefined(event.expiration_at_ms),
        canceledAt: status === 'CANCELED' ? new Date().toISOString() : undefined,
      },
      providerFromRevenueCatStore(event.store)
    );

    return {
      received: true,
      subscriptionId: result.id,
      eventType: event.type,
    };
  });
};
