'use client';

import { useState } from 'react';
import { CheckCircle2, Wand2 } from 'lucide-react';
import { CATEGORY_LABEL, ISSUE_DOT, ISSUE_STYLES, type SeoIssue } from '@/lib/dashboard/seo-audit';
import { SeoFixModal } from '@/components/seo-fix-modal';

type Props = {
  issues: SeoIssue[];
  appId: string;
  pagePath: string;
  githubConnected: boolean;
};

export function SeoIssuesPanel({ issues, appId, pagePath, githubConnected }: Props) {
  const [openIssueIndex, setOpenIssueIndex] = useState<number | null>(null);

  if (issues.length === 0) {
    return (
      <Section title="Audit results" description="Findings from the on-page SEO check">
        <div className="flex items-center gap-2 rounded-lg border border-emerald-400/15 bg-emerald-400/5 p-4 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          No issues found — this page passes every check.
        </div>
      </Section>
    );
  }

  return (
    <Section title="Audit results" description={`${issues.length} item${issues.length === 1 ? '' : 's'} to review`}>
      <ul className="space-y-2">
        {issues.map((issue, idx) => (
          <li key={idx} className={`rounded-lg border ${ISSUE_STYLES[issue.level]} bg-opacity-50 p-3`}>
            <div className="flex items-start gap-3">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${ISSUE_DOT[issue.level]}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-white">{issue.label}</p>
                  <span className="text-[10px] uppercase tracking-widest text-zinc-500">{CATEGORY_LABEL[issue.category]}</span>
                </div>
                {issue.detail && <p className="mt-1 text-xs text-zinc-400">{issue.detail}</p>}
                {issue.fix && (
                  <p className="mt-1.5 text-xs text-zinc-500">
                    <span className="font-semibold text-zinc-400">Fix:</span> {issue.fix}
                  </p>
                )}
                <div className="mt-2 flex items-center justify-end">
                  {githubConnected ? (
                    <button
                      onClick={() => setOpenIssueIndex(idx)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition-colors hover:border-cyan-400/45 hover:bg-cyan-400/15"
                    >
                      <Wand2 className="h-3 w-3" />
                      Fix
                    </button>
                  ) : (
                    <span
                      className="cursor-help text-[10px] text-zinc-600"
                      title="Connect a GitHub repo to this project to enable AI-powered fixes."
                    >
                      Connect GitHub to enable Fix
                    </span>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {openIssueIndex !== null && (
        <SeoFixModal
          appId={appId}
          pagePath={pagePath}
          issue={issues[openIssueIndex]}
          issueIndex={openIssueIndex}
          onClose={() => setOpenIssueIndex(null)}
        />
      )}
    </Section>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
      </div>
      {children}
    </div>
  );
}
