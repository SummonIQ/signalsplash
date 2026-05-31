import Stripe from 'stripe';

export const STRIPE_API_VERSION = '2026-04-22.dahlia';
const SIGNALSPLASH_PRO_PRODUCT_NAME = 'SignalSplash Pro';

let stripeClient: Stripe | null = null;
let resolvedProPriceId: string | null = null;

function readStripeSecretKey() {
  return process.env.STRIPE_SECRET_KEY ?? null;
}

function readConfiguredProPriceId() {
  return process.env.STRIPE_PRO_PRICE_ID ?? null;
}

function readConfiguredProProductId() {
  return process.env.STRIPE_PRO_PRODUCT_ID ?? null;
}

export function getStripe() {
  const secretKey = readStripeSecretKey();
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not set');
  }

  if (!stripeClient) {
    stripeClient = new Stripe(secretKey, {
      apiVersion: STRIPE_API_VERSION,
    });
  }

  return stripeClient;
}

function isLocalRequestOrigin(origin: string | null | undefined) {
  if (!origin) return false;

  try {
    const hostname = new URL(origin).hostname;
    return hostname === 'localhost'
      || hostname === '127.0.0.1'
      || hostname === '0.0.0.0'
      || hostname === '::1'
      || hostname.endsWith('.localhost');
  } catch {
    return false;
  }
}

export function getBillingAppUrl(requestOrigin?: string | null) {
  if (isLocalRequestOrigin(requestOrigin)) {
    return requestOrigin!;
  }

  return process.env.NEXT_PUBLIC_APP_URL
    ?? process.env.BETTER_AUTH_URL
    ?? requestOrigin
    ?? 'http://localhost:20010';
}

function isActiveRecurringMonthlyPrice(price: Stripe.Price) {
  return Boolean(
    price.active
      && price.type === 'recurring'
      && price.recurring?.interval === 'month',
  );
}

async function listRecurringPricesForProduct(stripe: Stripe, productId: string) {
  const { data } = await stripe.prices.list({
    product: productId,
    active: true,
    limit: 20,
  });

  return data.filter(isActiveRecurringMonthlyPrice);
}

export async function resolveProPriceId(stripe: Stripe = getStripe()) {
  if (resolvedProPriceId) return resolvedProPriceId;

  const configuredPriceId = readConfiguredProPriceId();
  if (configuredPriceId) {
    try {
      const price = await stripe.prices.retrieve(configuredPriceId);
      if (isActiveRecurringMonthlyPrice(price)) {
        resolvedProPriceId = price.id;
        return price.id;
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== 'resource_missing') throw error;
    }
  }

  const configuredProductId = readConfiguredProProductId();
  if (configuredProductId) {
    try {
      const prices = await listRecurringPricesForProduct(stripe, configuredProductId);
      if (prices[0]) {
        resolvedProPriceId = prices[0].id;
        return prices[0].id;
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== 'resource_missing') throw error;
    }
  }

  const products = await stripe.products.list({ active: true, limit: 100 });
  const signalsplashProduct = products.data.find((product) => product.name === SIGNALSPLASH_PRO_PRODUCT_NAME);

  if (signalsplashProduct) {
    const prices = await listRecurringPricesForProduct(stripe, signalsplashProduct.id);
    if (prices[0]) {
      resolvedProPriceId = prices[0].id;
      return prices[0].id;
    }
  }

  throw new Error('Unable to resolve an active recurring monthly Stripe price for SignalSplash Pro.');
}

export function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not set');
  }

  return secret;
}

export function isBillingConfigured() {
  return Boolean(
    readStripeSecretKey()
      && process.env.STRIPE_WEBHOOK_SECRET,
  );
}

export function isStripeTestMode() {
  return readStripeSecretKey()?.startsWith('sk_test_') ?? false;
}
