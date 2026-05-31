import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';

const WEBHOOK_FORWARD_URL = 'http://127.0.0.1:20010/api/stripe/webhook';
const WEB_APP_DIR = path.join(process.cwd(), 'apps/web');
const STRIPE_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
].join(',');

function commandFor(name: 'bun' | 'stripe') {
  if (process.platform === 'win32') {
    if (name === 'bun') return 'bun.exe';
    return 'stripe.exe';
  }

  return name === 'bun' ? 'bun' : 'stripe';
}

function parseEnvFile(filePath: string) {
  if (!existsSync(filePath)) return {};

  const contents = readFileSync(filePath, 'utf8');
  const env: Record<string, string> = {};

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const equalsIndex = line.indexOf('=');
    if (equalsIndex === -1) continue;

    const key = line.slice(0, equalsIndex).trim();
    let value = line.slice(equalsIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith('\'') && value.endsWith('\''))
    ) {
      value = value.slice(1, -1);
    }

    env[key] = value;
  }

  return env;
}

function relayOutput(stream: NodeJS.ReadableStream, writer: NodeJS.WriteStream) {
  stream.on('data', (chunk) => {
    writer.write(chunk);
  });
}

function matchWebhookSecret(chunk: string) {
  const match = chunk.match(/whsec_[A-Za-z0-9]+/);
  return match?.[0] ?? null;
}

function terminateProcess(child: ChildProcessWithoutNullStreams | null, signal: NodeJS.Signals = 'SIGTERM') {
  if (!child || child.killed) return;
  child.kill(signal);
}

async function startStripeListener(env: NodeJS.ProcessEnv) {
  if (!env.STRIPE_SECRET_KEY) {
    console.log('[dev] STRIPE_SECRET_KEY is not set. Starting app without Stripe webhook forwarding.');
    return { secret: null as string | null, process: null as ChildProcessWithoutNullStreams | null };
  }

  return await new Promise<{ secret: string | null; process: ChildProcessWithoutNullStreams | null }>((resolve) => {
    let settled = false;

    const stripe = spawn(
      commandFor('stripe'),
      [
        'listen',
        '--skip-update',
        '--events',
        STRIPE_EVENTS,
        '--forward-to',
        WEBHOOK_FORWARD_URL,
      ],
      {
        cwd: process.cwd(),
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    const settle = (secret: string | null, keepAlive: boolean) => {
      if (settled) return;
      settled = true;
      if (!keepAlive) terminateProcess(stripe);
      resolve({ secret, process: keepAlive ? stripe : null });
    };

    const handleOutput = (chunk: Buffer, writer: NodeJS.WriteStream) => {
      const text = chunk.toString();
      writer.write(text);

      const secret = matchWebhookSecret(text);
      if (secret) {
        settle(secret, true);
      }
    };

    stripe.stdout.on('data', (chunk) => handleOutput(chunk, process.stdout));
    stripe.stderr.on('data', (chunk) => handleOutput(chunk, process.stderr));

    stripe.once('error', (error) => {
      console.error('[dev] Failed to start Stripe CLI:', error);
      settle(null, false);
    });

    stripe.once('exit', (code) => {
      if (settled) return;
      if (code !== 0) {
        console.error(`[dev] Stripe CLI exited before startup (code ${code ?? 'unknown'}). Starting app without webhook forwarding.`);
      }
      settle(null, false);
    });

    setTimeout(() => {
      if (!settled) {
        console.warn('[dev] Timed out waiting for Stripe webhook secret. Starting app without webhook forwarding.');
        settle(null, false);
      }
    }, 15000);
  });
}

async function main() {
  const env = {
    ...parseEnvFile(path.join(WEB_APP_DIR, '.env.local')),
    ...process.env,
  };

  const stripeListener = await startStripeListener(env);
  const runtimeEnv = {
    ...env,
    ...(stripeListener.secret ? { STRIPE_WEBHOOK_SECRET: stripeListener.secret } : {}),
  };

  if (stripeListener.secret) {
    console.log(`[dev] Stripe webhook forwarding is active for ${WEBHOOK_FORWARD_URL}`);
  }

  const webApp = spawn(
    commandFor('bun'),
    ['run', 'dev'],
    {
      cwd: WEB_APP_DIR,
      env: runtimeEnv,
      stdio: ['inherit', 'pipe', 'pipe'],
    },
  );

  relayOutput(webApp.stdout, process.stdout);
  relayOutput(webApp.stderr, process.stderr);

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    terminateProcess(webApp, signal);
    terminateProcess(stripeListener.process, signal);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  webApp.once('exit', (code, signal) => {
    terminateProcess(stripeListener.process);
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

await main();
