import type { User } from '@prisma/client';

export const HOBBY_PLAN = 'hobby';
export const PRO_PLAN = 'pro';

const PRO_ACCESS_STATUSES = new Set([
  'active',
  'trialing',
  'past_due',
]);

export type BillingUser = Pick<
  User,
  'plan' | 'stripeSubscriptionStatus' | 'billingPeriodEndsAt'
>;

export function hasProAccess(user: BillingUser | null | undefined) {
  if (!user) return false;
  if (user.plan !== PRO_PLAN) return false;
  return PRO_ACCESS_STATUSES.has(user.stripeSubscriptionStatus ?? '');
}

export function planLabel(user: BillingUser | null | undefined) {
  if (hasProAccess(user)) return 'Pro';
  return 'Hobby';
}

export function normalizePlanFromSubscriptionStatus(status: string | null | undefined) {
  return PRO_ACCESS_STATUSES.has(status ?? '') ? PRO_PLAN : HOBBY_PLAN;
}
