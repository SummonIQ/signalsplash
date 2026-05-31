import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/lib/auth/current-user';
import { hasProAccess, planLabel } from '@/lib/billing/plans';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = await getCurrentUserFromHeaders(req.headers);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    billing: {
      plan: user.plan,
      planLabel: planLabel(user),
      hasProAccess: hasProAccess(user),
      stripeSubscriptionStatus: user.stripeSubscriptionStatus,
      billingPeriodEndsAt: user.billingPeriodEndsAt,
      hasStripeCustomer: Boolean(user.stripeCustomerId),
    },
  });
}
