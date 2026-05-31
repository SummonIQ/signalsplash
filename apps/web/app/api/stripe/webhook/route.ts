import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { HOBBY_PLAN, normalizePlanFromSubscriptionStatus } from '@/lib/billing/plans';
import { getStripe, getStripeWebhookSecret } from '@/lib/billing/stripe';
import { prisma } from '@/lib/db/prisma';

export const runtime = 'nodejs';

function stripeCustomerId(customer: string | Stripe.Customer | Stripe.DeletedCustomer | null) {
  if (!customer) return null;
  return typeof customer === 'string' ? customer : customer.id;
}

async function syncSubscription(subscription: Stripe.Subscription) {
  const customerId = stripeCustomerId(subscription.customer);
  const userIdFromMetadata = subscription.metadata?.userId || null;
  const orClauses: Array<
    | { id: string }
    | { stripeCustomerId: string }
    | { stripeSubscriptionId: string }
  > = [];

  if (userIdFromMetadata) {
    orClauses.push({ id: userIdFromMetadata });
  }
  if (customerId) {
    orClauses.push({ stripeCustomerId: customerId });
  }
  orClauses.push({ stripeSubscriptionId: subscription.id });

  const user = await prisma.user.findFirst({
    where: {
      OR: orClauses,
    },
  });

  if (!user) return;

  const status = subscription.status ?? null;
  const plan = normalizePlanFromSubscriptionStatus(status);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      plan,
      stripeCustomerId: customerId ?? user.stripeCustomerId,
      stripeSubscriptionId: plan === HOBBY_PLAN ? null : subscription.id,
      stripePriceId: subscription.items.data[0]?.price?.id ?? null,
      stripeSubscriptionStatus: status,
      billingPeriodEndsAt:
        typeof subscription.items.data[0]?.current_period_end === 'number'
          ? new Date(subscription.items.data[0].current_period_end * 1000)
          : null,
    },
  });
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing Stripe signature.' }, { status: 400 });
  }

  try {
    const body = await req.text();
    const event = stripe.webhooks.constructEvent(body, signature, getStripeWebhookSecret());

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId;
        const customerId = stripeCustomerId(session.customer);
        const subscriptionId =
          typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id ?? null;

        if (userId) {
          await prisma.user.update({
            where: { id: userId },
            data: {
              stripeCustomerId: customerId ?? undefined,
              stripeSubscriptionId: subscriptionId ?? undefined,
            },
          }).catch(() => {});
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        await syncSubscription(event.data.object as Stripe.Subscription);
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Stripe] webhook error', error);
    return NextResponse.json({ error: 'Webhook verification failed.' }, { status: 400 });
  }
}
