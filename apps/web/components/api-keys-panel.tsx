'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

type ApiKeyItem = {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

const DEFAULT_API_KEY_NAME = 'Server SDK';

async function readJsonResponse(response: Response) {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function ApiKeysPanel() {
  const { track } = useAnalytics();
  const routeParams = useParams<{ app?: string }>();
  const appSlug = routeParams?.app ?? 'all';
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [canUseApi, setCanUseApi] = useState(false);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  async function loadApiKeys() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/account/api-keys', { cache: 'no-store' });
      const data = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : `Failed to load API keys${response.status ? ` (${response.status})` : ''}.`,
        );
      }

      setCanUseApi(Boolean(data?.canUseApi));
      setApiKeys(Array.isArray(data?.apiKeys) ? data.apiKeys as ApiKeyItem[] : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load API keys.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApiKeys().catch(() => {});
  }, []);

  useEffect(() => {
    if (!loading && !canUseApi) {
      track('plan_limit_reached', { feature: 'api_keys', plan: 'hobby' });
      track('upgrade_cta_viewed', { surface: 'api_keys', plan: 'pro' });
    }
  }, [canUseApi, loading, track]);

  async function createApiKey() {
    setCreating(true);
    setError(null);
    setCreatedToken(null);

    try {
      const response = await fetch('/api/account/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: DEFAULT_API_KEY_NAME }),
      });
      const data = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : `Failed to create API key${response.status ? ` (${response.status})` : ''}.`,
        );
      }

      setCreatedToken(typeof data?.token === 'string' ? data.token : null);
      if (data?.apiKey && typeof data.apiKey === 'object') {
        setApiKeys((current) => [data.apiKey as ApiKeyItem, ...current]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create API key.');
    } finally {
      setCreating(false);
    }
  }

  async function revokeApiKey(id: string) {
    setError(null);

    try {
      const response = await fetch(`/api/account/api-keys/${id}`, { method: 'DELETE' });
      const data = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : `Failed to revoke API key${response.status ? ` (${response.status})` : ''}.`,
        );
      }

      setApiKeys((current) =>
        current.map((apiKey) => (apiKey.id === id ? { ...apiKey, revokedAt: new Date().toISOString() } : apiKey)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke API key.');
    }
  }

  return (
    <div className="rounded-xl border dashboard-card dashboard-card-quiet p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Server SDK & API keys</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Create a Pro API key to read SignalSplash data from your backend or the server SDK.
          </p>
        </div>
        <code className="rounded-md border border-white/[0.08] bg-black/20 px-2.5 py-1 text-xs text-cyan-300">
          @summoniq/signalsplash-server-sdk
        </code>
      </div>

      {!canUseApi && !loading ? (
        <div className="mt-5 rounded-xl border border-cyan-400/15 bg-cyan-400/5 p-4">
          <p className="text-sm font-medium text-white">API access is a Pro feature.</p>
          <p className="mt-1 text-sm text-zinc-400">
            Upgrade your plan to create API keys and use the server SDK or direct read API.
          </p>
          <Link
            href={`/${appSlug}/billing`}
            onClick={() => {
              track('locked_feature_clicked', { feature: 'api_keys', plan: 'hobby' });
              track('upgrade_cta_clicked', { surface: 'api_keys', plan: 'pro' });
            }}
            className="mt-3 inline-flex items-center rounded-lg bg-cyan-400 px-3 py-2 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300"
          >
            Upgrade to Pro
          </Link>
        </div>
      ) : loading ? (
        <p className="mt-5 text-sm text-zinc-500">Loading API keys…</p>
      ) : (
        <>
          {createdToken ? (
            <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
              <p className="text-sm font-medium text-white">API key created</p>
              <p className="mt-1 text-sm text-zinc-400">This token is shown once. Save it somewhere secure.</p>
              <pre className="mt-3 overflow-x-auto rounded-lg border border-white/[0.06] bg-black/30 p-3 text-sm text-emerald-300">{createdToken}</pre>
            </div>
          ) : null}

          <div className="mt-5 rounded-xl border border-white/[0.06] bg-black/20 p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Quick start</p>
            <pre className="mt-3 overflow-x-auto text-sm text-zinc-300">{`import { SignalSplashServerSdk } from '@summoniq/signalsplash-server-sdk';

const sdk = new SignalSplashServerSdk({
  apiKey: process.env.SIGNALSPLASH_API_KEY!,
});

const summary = await sdk.summary({ appId: 'signalsplash' });`}</pre>
          </div>

          <div className="mt-3 rounded-xl border border-white/[0.06] bg-black/20 p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">MCP server</p>
            <p className="mt-2 text-sm text-zinc-500">
              Use this same API key with the hosted SignalSplash MCP endpoint to expose
              overview, source, funnel, event, session, user, and web vitals tools to AI clients.
            </p>
            <pre className="mt-3 overflow-x-auto text-sm text-zinc-300">{`URL: https://signalsplash.com/api/mcp
Authorization: Bearer ss_live_...`}</pre>
            <Link href="/help/mcp" className="mt-3 inline-flex text-sm font-medium text-cyan-300 hover:text-cyan-200">
              MCP setup guide
            </Link>
          </div>

          {error ? <p className="mt-3 text-sm text-red-400">{error}</p> : null}

          <div className="mt-5">
            {apiKeys.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] bg-black/20 p-5">
                <div className="max-w-md">
                  <h3 className="text-sm font-semibold text-white">No API keys yet</h3>
                  <p className="mt-1 text-sm text-zinc-500">
                    Create a server SDK key to read SignalSplash data from your backend.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={createApiKey}
                  disabled={creating}
                  className="mt-4 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creating ? 'Creating…' : 'Create SDK key'}
                </button>
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">API keys</h3>
                    <p className="mt-1 text-sm text-zinc-500">
                      Manage server access tokens for the server SDK and direct read API.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={createApiKey}
                    disabled={creating}
                    className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {creating ? 'Creating…' : 'Create SDK key'}
                  </button>
                </div>
                <div className="space-y-3">
                  {apiKeys.map((apiKey) => (
                    <div
                      key={apiKey.id}
                      className="flex flex-col gap-3 rounded-xl border dashboard-card dashboard-card-quiet dashboard-card-border-only p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{apiKey.name}</p>
                        <p className="mt-1 text-xs text-zinc-500">
                          {apiKey.tokenPrefix}… · Created {new Date(apiKey.createdAt).toLocaleDateString()}
                          {apiKey.lastUsedAt ? ` · Last used ${new Date(apiKey.lastUsedAt).toLocaleDateString()}` : ''}
                          {apiKey.revokedAt ? ' · Revoked' : ''}
                        </p>
                      </div>
                      {!apiKey.revokedAt ? (
                        <button
                          type="button"
                          onClick={() => revokeApiKey(apiKey.id)}
                          className="rounded-lg border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs font-medium text-red-300 transition hover:bg-red-400/10"
                        >
                          Revoke
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
