import { NextRequest, NextResponse } from 'next/server';
import { getBillingAppUrl, getStripe, isBillingConfigured } from '@/lib/billing/stripe';
import { getCurrentUserFromHeaders } from '@/lib/auth/current-user';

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

    if (!user.stripeCustomerId) {
      return NextResponse.json({ error: 'No Stripe customer is attached to this account yet.' }, { status: 400 });
    }

    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${getBillingAppUrl(req.nextUrl.origin)}/billing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('[Billing] portal error', error);
    return NextResponse.json({ error: 'Unable to open billing portal.' }, { status: 500 });
  }
}
