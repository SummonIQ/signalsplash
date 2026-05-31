'use client';

import { RefreshCw, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

export function AISummaryWidget({ appId, timeframe }: { appId: string; timeframe: string }) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/ai-summary?appId=${encodeURIComponent(appId)}&tf=${encodeURIComponent(timeframe)}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setSummary(data.summary ?? '');
      setGeneratedAt(data.generatedAt ?? Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId, timeframe]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
          <Sparkles className="h-3 w-3 text-violet-300" />
          <span>AI summary · last {timeframe}</span>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200 disabled:cursor-wait disabled:opacity-50"
          title="Regenerate"
          aria-label="Regenerate summary"
        >
          <RefreshCw className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && !summary ? (
          <div className="space-y-2">
            <div className="h-3 w-full animate-pulse rounded bg-white/[0.06]" />
            <div className="h-3 w-[92%] animate-pulse rounded bg-white/[0.06]" />
            <div className="h-3 w-[78%] animate-pulse rounded bg-white/[0.06]" />
          </div>
        ) : error ? (
          <p className="text-sm text-rose-300/80">{error}</p>
        ) : summary ? (
          <p className="text-sm leading-relaxed text-zinc-200">{summary}</p>
        ) : (
          <p className="text-sm text-zinc-500">No summary yet.</p>
        )}
      </div>

      {generatedAt && !loading ? (
        <p className="font-mono text-[10px] text-zinc-600">
          Generated {new Date(generatedAt).toLocaleTimeString()}
        </p>
      ) : null}
    </div>
  );
}
