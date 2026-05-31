import { NextRequest, NextResponse } from 'next/server';
import { PRO_PLAN, hasProAccess } from '@/lib/billing/plans';
import { getBillingAppUrl, getStripe, isBillingConfigured, resolveProPriceId } from '@/lib/billing/stripe';
import { getCurrentUserFromHeaders } from '@/lib/auth/current-user';
import { prisma } from '@/lib/db/prisma';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    if (!isBillingConfigured()) {
      return NextResponse.json({ error: 'Billing is not configured in this environment.' }, { status: 503 });
    }

    const user = await getCurrentUserFromHeaders(req.headers);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (hasProAccess(user)) {
      return NextResponse.json({ error: 'Pro is already active for this account.' }, { status: 400 });
    }

    const stripe = getStripe();
    const proPriceId = await resolveProPriceId(stripe);
    const baseUrl = getBillingAppUrl(req.nextUrl.origin);
    let customerId = user.stripeCustomerId ?? undefined;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: {
          userId: user.id,
          plan: PRO_PLAN,
        },
      });

      customerId = customer.id;
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customer.id },
      });
    }

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      allow_promotion_codes: true,
      line_items: [
        {
          price: proPriceId,
          quantity: 1,
        },
      ],
      subscription_data: {
        trial_period_days: 14,
        metadata: {
          userId: user.id,
          plan: PRO_PLAN,
        },
      },
      metadata: {
        userId: user.id,
        plan: PRO_PLAN,
      },
      success_url: `${baseUrl}/billing?success=1`,
      cancel_url: `${baseUrl}/billing?canceled=1`,
    });

    return NextResponse.json({ url: checkoutSession.url });
  } catch (error) {
    console.error('[Billing] checkout error', error);
    return NextResponse.json({ error: 'Unable to start checkout.' }, { status: 500 });
  }
}
