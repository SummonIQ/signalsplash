'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';
import { signIn } from '@/lib/auth/client';
export default function LoginPage() {
  const { track } = useAnalytics();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  function redirectToDashboard() {
    window.location.assign('/all/overview');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    track('dashboard_signin_attempted', { method: 'password' });

    const { error } = await signIn.email({ email, password });

    if (error) {
      track('dashboard_signin_failed', { method: 'password' });
      setError(error.message ?? 'Invalid email or password.');
      setLoading(false);
      return;
    }

    track('dashboard_signin_succeeded', { method: 'password' });
    redirectToDashboard();
  }

  async function handlePasskey() {
    setError('');
    setPasskeyLoading(true);
    track('dashboard_signin_attempted', { method: 'passkey' });

    const result = await (signIn as any).passkey();
    const error = result?.error;
    if (error) {
      track('dashboard_signin_failed', { method: 'passkey' });
      setError(error.message ?? 'Passkey sign-in failed.');
      setPasskeyLoading(false);
      return;
    }

    track('dashboard_signin_succeeded', { method: 'passkey' });
    redirectToDashboard();
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold text-white">Sign in</h1>
        <p className="mt-1 text-sm text-zinc-400">Welcome back to SignalSplash</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-300" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email webauthn"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/30"
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-300" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/30"
            placeholder="••••••••"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading || passkeyLoading}
          className="w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-medium text-zinc-900 transition hover:bg-cyan-300 disabled:opacity-50"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.06]" />
        <span className="text-xs text-zinc-600">or</span>
        <div className="h-px flex-1 bg-white/[0.06]" />
      </div>

      <button
        type="button"
        onClick={handlePasskey}
        disabled={loading || passkeyLoading}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.04] py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/[0.07] disabled:opacity-50"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2a5 5 0 1 0 0 10A5 5 0 0 0 12 2z" />
          <path d="M8 14a6 6 0 0 0-6 6h8" />
          <path d="M16 18h6m-3-3v6" />
        </svg>
        {passkeyLoading ? 'Waiting for passkey…' : 'Sign in with passkey'}
      </button>

      <p className="mt-5 text-center text-sm text-zinc-500">
        Don&apos;t have an account?{' '}
        <Link href="/signup" className="text-cyan-400 hover:text-cyan-300">
          Sign up
        </Link>
      </p>
    </div>
  );
}
