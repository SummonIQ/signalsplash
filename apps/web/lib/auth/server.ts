import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { passkey } from '@better-auth/passkey';
import { prisma } from '@/lib/db/prisma';

const isProd = process.env.NODE_ENV === 'production';
const appUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:20010';
const rpID = isProd ? 'signalsplash.com' : 'localhost';

export const auth = betterAuth({
  appName: 'SignalSplash',
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  advanced: {
    cookiePrefix: 'signalsplash',
  },

  trustedOrigins: [
    'http://localhost:20010',
    'https://signalsplash.com',
    'https://www.signalsplash.com',
    ...(appUrl ? [appUrl] : []),
  ],

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,
    cookie: {
      secure: isProd,
      sameSite: 'lax',
    },
  },

  user: {
    additionalFields: {
      firstName: {
        type: 'string',
        required: true,
        input: true,
      },
      lastName: {
        type: 'string',
        required: true,
        input: true,
      },
    },
  },

  plugins: [
    passkey({
      rpID,
      rpName: 'SignalSplash',
      origin: appUrl,
    }),
  ],
});
