'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, GitBranch, GitPullRequest, Loader2, X } from 'lucide-react';
import type { SeoIssue } from '@/lib/dashboard/seo-audit';

type Stage = 'generating' | 'preview' | 'creating' | 'created' | 'merging' | 'merged' | 'error';

type Preview = {
  filePath: string;
  newContent: string;
  originalContent: string | null;
  explanation: string;
  candidates: string[];
  defaultBranch: string;
  repo: string;
};

type CreatedPR = {
  prNumber: number;
  prUrl: string;
};

interface Props {
  appId: string;
  pagePath: string;
  issue: SeoIssue;
  issueIndex: number;
  onClose: () => void;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function diffLines(original: string | null, next: string) {
  if (original == null) {
    return next.split('\n').map((line) => ({ kind: 'add' as const, line }));
  }
  const oLines = original.split('\n');
  const nLines = next.split('\n');
  // Very small LCS-based diff. Inputs are bounded by MAX_FILE_BYTES on the server.
  const m = oLines.length;
  const n = nLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oLines[i] === nLines[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: Array<{ kind: 'context' | 'add' | 'remove'; line: string }> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oLines[i] === nLines[j]) {
      out.push({ kind: 'context', line: oLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: 'remove', line: oLines[i] });
      i++;
    } else {
      out.push({ kind: 'add', line: nLines[j] });
      j++;
    }
  }
  while (i < m) out.push({ kind: 'remove', line: oLines[i++] });
  while (j < n) out.push({ kind: 'add', line: nLines[j++] });
  return out;
}

export function SeoFixModal({ appId, pagePath, issue, issueIndex, onClose }: Props) {
  const [stage, setStage] = useState<Stage>('generating');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [editedContent, setEditedContent] = useState<string>('');
  const [branches, setBranches] = useState<string[]>([]);
  const [baseBranch, setBaseBranch] = useState<string>('');
  const [branchName, setBranchName] = useState<string>('');
  const [createdPR, setCreatedPR] = useState<CreatedPR | null>(null);
  const [mergedSha, setMergedSha] = useState<string | null>(null);

  // Generate preview on mount
  useEffect(() => {
    let cancelled = false;
    setStage('generating');
    setError(null);
    fetch('/api/seo/fix/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appId, pagePath, issueIndex }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data?.error ?? `Preview failed (${res.status})`);
          setStage('error');
          return;
        }
        const p: Preview = data;
        setPreview(p);
        setEditedContent(p.newContent);
        setBaseBranch(p.defaultBranch);
        setBranchName(`signalsplash/seo-${slugify(issue.label)}-${slugify(pagePath || 'home') || 'page'}`);
        setStage('preview');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Preview failed');
        setStage('error');
      });
    return () => {
      cancelled = true;
    };
  }, [appId, pagePath, issueIndex, issue.label]);

  // Load branches once preview is ready
  useEffect(() => {
    if (stage !== 'preview') return;
    let cancelled = false;
    fetch(`/api/seo/fix/branches?appId=${encodeURIComponent(appId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.branches)) setBranches(data.branches);
      })
      .catch(() => {
        // Non-fatal — user can still type a branch name.
      });
    return () => {
      cancelled = true;
    };
  }, [appId, stage]);

  const diff = useMemo(() => {
    if (!preview) return [];
    return diffLines(preview.originalContent, editedContent);
  }, [preview, editedContent]);

  async function handleCreatePR() {
    if (!preview) return;
    setStage('creating');
    setError(null);
    try {
      const res = await fetch('/api/seo/fix/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appId,
          baseBranch,
          branchName,
          filePath: preview.filePath,
          newContent: editedContent,
          explanation: preview.explanation,
          commitMessage: `seo: ${issue.label}`,
          prTitle: `SEO fix: ${issue.label}`,
          prBody: [
            `**Issue:** ${issue.label}`,
            issue.detail ? `**Detail:** ${issue.detail}` : '',
            `**Page:** ${pagePath}`,
            preview.explanation ? `\n${preview.explanation}` : '',
            `\n_Generated by SignalSplash._`,
          ].filter(Boolean).join('\n'),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? `Apply failed (${res.status})`);
        setStage('preview');
        return;
      }
      setCreatedPR({ prNumber: data.prNumber, prUrl: data.prUrl });
      setStage('created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Apply failed');
      setStage('preview');
    }
  }

  async function handleMerge() {
    if (!createdPR) return;
    setStage('merging');
    setError(null);
    try {
      const res = await fetch('/api/seo/fix/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId, prNumber: createdPR.prNumber }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? `Merge failed (${res.status})`);
        setStage('created');
        return;
      }
      setMergedSha(typeof data?.sha === 'string' ? data.sha : null);
      setStage('merged');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Merge failed');
      setStage('created');
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-950 shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/[0.06] p-5">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">{issue.label}</h2>
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              {pagePath}{preview ? ` · ${preview.repo}` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-3 rounded-md p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-300"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {stage === 'generating' && (
            <div className="flex h-64 flex-col items-center justify-center gap-3 p-6 text-sm text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
              <span>Scanning the repo and generating a fix…</span>
              <span className="text-xs text-zinc-600">This usually takes 10–30 seconds.</span>
            </div>
          )}

          {stage === 'error' && (
            <div className="space-y-3 p-6 text-sm">
              <div className="rounded-md border border-rose-400/20 bg-rose-400/10 p-3 text-rose-200">
                {error ?? 'Something went wrong.'}
              </div>
              <button
                onClick={onClose}
                className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.06]"
              >
                Close
              </button>
            </div>
          )}

          {(stage === 'preview' || stage === 'creating') && preview && (
            <div className="space-y-5 p-5">
              {preview.explanation && (
                <p className="rounded-md border border-cyan-400/15 bg-cyan-400/[0.04] p-3 text-xs text-cyan-100/80">
                  {preview.explanation}
                </p>
              )}

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">File to edit</label>
                <p className="mt-1 break-all font-mono text-xs text-zinc-300">{preview.filePath}</p>
                {preview.candidates.length > 1 && (
                  <p className="mt-1 text-[11px] text-zinc-600">
                    Other candidates considered: {preview.candidates.filter((c) => c !== preview.filePath).join(', ')}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Proposed change</label>
                <div className="mt-1.5 max-h-[280px] overflow-auto rounded-md border border-white/[0.06] bg-black/40 font-mono text-[11px] leading-relaxed">
                  {diff.length === 0 ? (
                    <div className="p-3 text-zinc-600">No textual differences detected.</div>
                  ) : (
                    diff.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.kind === 'add' ? 'bg-emerald-500/[0.08] text-emerald-300' :
                          line.kind === 'remove' ? 'bg-rose-500/[0.08] text-rose-300 line-through decoration-rose-500/40' :
                          'text-zinc-500'
                        }
                      >
                        <span className="inline-block w-5 select-none pl-1.5 pr-1 text-zinc-700">
                          {line.kind === 'add' ? '+' : line.kind === 'remove' ? '−' : ' '}
                        </span>
                        <span className="whitespace-pre-wrap break-all">{line.line || '​'}</span>
                      </div>
                    ))
                  )}
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-[11px] text-zinc-500 hover:text-zinc-300">Edit raw file content</summary>
                  <textarea
                    value={editedContent}
                    onChange={(e) => setEditedContent(e.target.value)}
                    spellCheck={false}
                    className="mt-2 h-48 w-full resize-y rounded-md border border-white/[0.08] bg-black/40 p-2 font-mono text-[11px] text-zinc-200 focus:border-cyan-400/40 focus:outline-none"
                  />
                </details>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Base branch (PR target)</label>
                  {branches.length > 0 ? (
                    <select
                      value={baseBranch}
                      onChange={(e) => setBaseBranch(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-sm text-white focus:border-cyan-400/40 focus:outline-none"
                    >
                      {branches.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={baseBranch}
                      onChange={(e) => setBaseBranch(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-2 text-sm text-white focus:border-cyan-400/40 focus:outline-none"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">New branch name</label>
                  <div className="mt-1.5 flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-2">
                    <GitBranch className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <input
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      spellCheck={false}
                      className="w-full bg-transparent text-sm text-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && stage === 'preview' && (
                <div className="rounded-md border border-rose-400/20 bg-rose-400/10 p-3 text-xs text-rose-200">{error}</div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  onClick={onClose}
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.06]"
                  disabled={stage === 'creating'}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreatePR}
                  disabled={stage === 'creating' || !branchName || !baseBranch}
                  className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs text-cyan-200 transition-colors hover:bg-cyan-400/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {stage === 'creating' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Creating PR…
                    </>
                  ) : (
                    <>
                      <GitPullRequest className="h-3.5 w-3.5" />
                      Create pull request
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {(stage === 'created' || stage === 'merging' || stage === 'merged') && createdPR && (
            <div className="space-y-4 p-6">
              <div className="rounded-md border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
                <div className="flex items-center gap-2 text-sm text-emerald-200">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Pull request #{createdPR.prNumber} created</span>
                </div>
                <a
                  href={createdPR.prUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-300/90 hover:text-emerald-200"
                >
                  Open on GitHub <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {stage === 'merged' ? (
                <div className="rounded-md border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-sm text-emerald-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    PR merged into {baseBranch}.
                  </div>
                  {mergedSha && (
                    <p className="mt-1 font-mono text-[11px] text-emerald-300/70">commit {mergedSha.slice(0, 7)}</p>
                  )}
                </div>
              ) : (
                <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-4">
                  <p className="text-xs text-zinc-400">
                    Review the PR on GitHub, or merge it now using a squash merge into <span className="font-mono text-zinc-300">{baseBranch}</span>.
                  </p>
                  {error && (
                    <div className="mt-3 rounded-md border border-rose-400/20 bg-rose-400/10 p-2 text-xs text-rose-200">{error}</div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={onClose}
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.06]"
                >
                  Done
                </button>
                {stage !== 'merged' && (
                  <button
                    onClick={handleMerge}
                    disabled={stage === 'merging'}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-200 transition-colors hover:bg-emerald-400/15 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {stage === 'merging' ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Merging…
                      </>
                    ) : (
                      <>
                        <GitPullRequest className="h-3.5 w-3.5" />
                        Merge now
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
