import type { Subscription, SubscriptionStatus } from '@prisma/client';

const ACTIVE_STATUSES: SubscriptionStatus[] = ['ACTIVE', 'TRIALING'];

export function hasActiveEntitlement(subscription: Subscription | null): boolean {
  if (!subscription) return false;
  if (!ACTIVE_STATUSES.includes(subscription.status)) return false;

  if (subscription.expiresAt && subscription.expiresAt.getTime() < Date.now()) {
    return false;
  }

  if (subscription.status === 'TRIALING' && subscription.trialEndsAt && subscription.trialEndsAt.getTime() < Date.now()) {
    return false;
  }

  return true;
}
