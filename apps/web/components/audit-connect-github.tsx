'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Github, Loader2, Search } from 'lucide-react';

interface RepoOption {
  fullName: string;
  owner: string;
  name: string;
  private: boolean;
  defaultBranch: string;
}

interface Props {
  appId: string;
  appName: string;
  hasToken: boolean;
  selectedRepo: { owner: string; name: string } | null;
  pickerInitiallyOpen: boolean;
}

export function AuditConnectGithub({ appId, appName, hasToken, selectedRepo, pickerInitiallyOpen }: Props) {
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(pickerInitiallyOpen && hasToken && !selectedRepo);
  const [repos, setRepos] = useState<RepoOption[] | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pickerOpen || repos !== null) return;
    setLoading(true);
    fetch(`/api/integrations/github/repos?app=${encodeURIComponent(appId)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setRepos(j.repos);
      })
      .catch((e) => setError(String(e?.message ?? e)))
      .finally(() => setLoading(false));
  }, [pickerOpen, repos, appId]);

  const onConnect = () => {
    window.location.href = `/api/integrations/github/connect?app=${encodeURIComponent(appId)}`;
  };

  const onSelect = async (repo: RepoOption) => {
    setSubmitting(repo.fullName);
    setError(null);
    try {
      const res = await fetch('/api/integrations/github/select-repo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: appId, owner: repo.owner, name: repo.name }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? `Status ${res.status}`);
      }
      setPickerOpen(false);
      router.refresh();
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    } finally {
      setSubmitting(null);
    }
  };

  const onDisconnect = async () => {
    setSubmitting('disconnect');
    try {
      await fetch('/api/integrations/github/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: appId }),
      });
      router.refresh();
    } finally {
      setSubmitting(null);
    }
  };

  if (!hasToken) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.04]">
            <Github className="h-5 w-5 text-zinc-300" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-white">Connect a GitHub repo for {appName}</h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              The audit reconciles your tracked events against the calls already in your code so we never suggest
              something you&apos;ve already implemented. Connect a repo to enable suggestions.
            </p>
            <button
              type="button"
              onClick={onConnect}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/[0.08]"
            >
              <Github className="h-3.5 w-3.5" />
              Connect GitHub
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedRepo || pickerOpen) {
    const filtered = (repos ?? []).filter((r) => r.fullName.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5">
        <div className="flex items-start gap-3">
          <Github className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-white">Pick the repo for {appName}</h3>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              We&apos;ll scan it for existing track() and identify() calls.
            </p>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search repositories…"
                className="w-full rounded-md border border-white/[0.08] bg-black/40 pl-8 pr-3 py-1.5 text-xs text-white outline-none placeholder:text-zinc-600 focus:border-white/[0.18]"
              />
            </div>

            {error && <p className="mt-3 text-[11px] text-rose-300">{error}</p>}

            <div className="mt-3 max-h-64 overflow-y-auto rounded-md border border-white/[0.06] bg-black/30">
              {loading && (
                <div className="flex items-center gap-2 px-3 py-3 text-xs text-zinc-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading your repositories…
                </div>
              )}
              {!loading && filtered.length === 0 && repos !== null && (
                <p className="px-3 py-3 text-xs text-zinc-500">No matching repositories.</p>
              )}
              {!loading &&
                filtered.map((r) => (
                  <button
                    key={r.fullName}
                    type="button"
                    onClick={() => onSelect(r)}
                    disabled={submitting !== null}
                    className="flex w-full items-center justify-between gap-3 border-b border-white/[0.04] px-3 py-2 text-left text-xs hover:bg-white/[0.03] disabled:opacity-50"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-zinc-200">{r.fullName}</span>
                      {r.private && (
                        <span className="rounded border border-white/10 bg-white/[0.03] px-1 py-0.5 text-[9px] uppercase tracking-wider text-zinc-500">
                          Private
                        </span>
                      )}
                    </span>
                    {submitting === r.fullName ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
                    ) : (
                      <span className="text-[10px] text-zinc-600">{r.defaultBranch}</span>
                    )}
                  </button>
                ))}
            </div>

            <div className="mt-3 flex items-center gap-3 text-[11px]">
              <button type="button" onClick={onDisconnect} className="text-zinc-500 hover:text-rose-300">
                Disconnect GitHub
              </button>
              {selectedRepo && (
                <button type="button" onClick={() => setPickerOpen(false)} className="text-zinc-500 hover:text-white">
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2.5">
      <Github className="h-3.5 w-3.5 text-zinc-400" />
      <span className="text-xs text-zinc-300">
        Linked to <span className="font-mono text-white">{selectedRepo.owner}/{selectedRepo.name}</span>
      </span>
      <div className="ml-auto flex items-center gap-3 text-[11px]">
        <button type="button" onClick={() => setPickerOpen(true)} className="text-zinc-400 hover:text-white">
          Change repo
        </button>
        <button type="button" onClick={onDisconnect} className="text-zinc-500 hover:text-rose-300">
          Disconnect
        </button>
      </div>
    </div>
  );
}
