import { createAuthClient } from 'better-auth/react';
import { passkeyClient } from '@better-auth/passkey/client';

const authBaseURL =
  typeof window !== 'undefined'
    ? window.location.origin
    : process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:20010';

export const authClient = createAuthClient({
  baseURL: authBaseURL,
  plugins: [passkeyClient()],
});

export const { signIn, signUp, signOut, useSession, passkey } = authClient;
