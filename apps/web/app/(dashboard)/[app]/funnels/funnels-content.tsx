'use client';

import { CirclePlus, GripVertical, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DashboardPage } from '@/components/dashboard-page';

interface FunnelStep {
  id: string;
  eventName: string;
}

interface Funnel {
  id: string;
  appId: string;
  name: string;
  steps: FunnelStep[];
  stepCounts?: Array<{ name: string; count: number }>;
  createdAt: number;
}

interface FunnelsContentProps {
  appId: string | null;
  appName: string;
  from?: number;
  to?: number;
}

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

export function FunnelsContent({ appId, appName, from, to }: FunnelsContentProps) {
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<Funnel | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams();
        if (appId) params.set('app', appId);
        if (from) params.set('from', String(from));
        if (to) params.set('to', String(to));
        const res = await fetch(`/api/funnels?${params.toString()}`);
        const data = (await res.json()) as { funnels?: Funnel[] };
        if (!cancelled) setFunnels(data.funnels ?? []);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [appId, from, to]);

  function startNew() {
    if (!appId) return;
    setEditing({
      id: generateId(),
      appId,
      name: '',
      steps: [{ id: generateId(), eventName: '' }],
      createdAt: Date.now(),
    });
  }

  async function saveEditing() {
    if (!editing) return;
    if (!editing.name.trim()) return;
    const cleanSteps = editing.steps.filter((s) => s.eventName.trim().length > 0);
    if (cleanSteps.length === 0) return;
    const cleaned: Funnel = { ...editing, steps: cleanSteps };
    setSaving(true);
    try {
      const res = await fetch('/api/funnels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleaned),
      });
      if (!res.ok) return;
      setFunnels((prev) => {
        const exists = prev.some((f) => f.id === cleaned.id);
        return exists ? prev.map((f) => (f.id === cleaned.id ? cleaned : f)) : [cleaned, ...prev];
      });
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  async function removeFunnel(id: string) {
    setFunnels((prev) => prev.filter((f) => f.id !== id));
    await fetch(`/api/funnels?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  return (
    <DashboardPage
      title="Funnels"
      description={`Define multi-step conversion funnels for ${appName}.`}
      actions={
        <button
          onClick={startNew}
          disabled={!appId}
          className="flex items-center gap-2 rounded-lg bg-cyan-400/10 pl-3 pr-4 py-2.5 text-sm font-medium text-cyan-300 transition-colors hover:bg-cyan-400/15 disabled:opacity-40"
        >
          <CirclePlus className="h-4 w-4" />
          New funnel
        </button>
      }
    >
      {!appId ? (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
          <p className="text-sm text-zinc-400">Select a project to manage funnels.</p>
        </div>
      ) : !loaded ? null : funnels.length === 0 && !editing ? (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
          <p className="text-sm text-zinc-400">No funnels defined yet.</p>
          <p className="mt-1 text-xs text-zinc-600">Create one to track how users move through a sequence of events.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {funnels.map((funnel) => (
            <FunnelCard
              key={funnel.id}
              funnel={funnel}
              onEdit={() => setEditing({ ...funnel })}
              onRemove={() => removeFunnel(funnel.id)}
            />
          ))}
        </div>
      )}

      {editing && (
        <FunnelEditor
          funnel={editing}
          saving={saving}
          onChange={setEditing}
          onCancel={() => setEditing(null)}
          onSave={saveEditing}
        />
      )}
    </DashboardPage>
  );
}

function getFunnelDiagnostics(funnel: Funnel) {
  const counts = new Map((funnel.stepCounts ?? []).map((step) => [step.name, step.count]));
  const stepCounts = funnel.steps.map((step) => ({
    ...step,
    count: counts.get(step.eventName) ?? 0,
  }));
  const issues: string[] = [];
  const firstCount = stepCounts[0]?.count ?? 0;

  if (firstCount === 0) {
    issues.push('The first step has no observed sessions yet.');
  } else if (firstCount < 10) {
    issues.push('Low sample size: collect more data before judging conversion.');
  }

  for (let index = 1; index < stepCounts.length; index += 1) {
    const previous = stepCounts[index - 1];
    const current = stepCounts[index];
    if (current.count === 0) {
      issues.push(`No observed sessions reached ${current.eventName}.`);
      continue;
    }
    if (previous.count > 0 && current.count > previous.count) {
      issues.push(`${current.eventName} fires more often than the previous step; it may also happen outside this funnel.`);
      continue;
    }
    if (previous.count >= 10 && current.count / previous.count < 0.25) {
      issues.push(`High drop-off before ${current.eventName}.`);
    }
  }

  return { stepCounts, issues: issues.slice(0, 3) };
}

function FunnelCard({
  funnel,
  onEdit,
  onRemove,
}: {
  funnel: Funnel;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { stepCounts, issues } = getFunnelDiagnostics(funnel);
  const firstCount = Math.max(stepCounts[0]?.count ?? 0, 0);
  const finalCount = Math.max(stepCounts[stepCounts.length - 1]?.count ?? 0, 0);
  const conversion = firstCount > 0 ? Math.round((finalCount / firstCount) * 100) : 0;
  const healthLabel = issues.length === 0 ? 'Healthy' : issues.some((issue) => issue.startsWith('No observed') || issue.startsWith('The first')) ? 'Needs events' : 'Review';
  const healthClass = issues.length === 0
    ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'
    : healthLabel === 'Needs events'
      ? 'border-rose-400/20 bg-rose-400/10 text-rose-300'
      : 'border-amber-400/20 bg-amber-400/10 text-amber-300';

  return (
    <div className="rounded-xl border dashboard-card dashboard-card-violet p-5">
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-white">{funnel.name}</h3>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${healthClass}`}>
              {healthLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {funnel.steps.length} steps · {finalCount.toLocaleString()} completions · {conversion}% conversion
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onEdit}
            className="rounded-md px-2 py-1 text-xs text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-300"
          >
            Edit
          </button>
          <button
            onClick={onRemove}
            className="rounded-md p-1 text-zinc-600 transition-colors hover:bg-red-400/5 hover:text-red-400"
            aria-label="Delete funnel"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <ol className="mt-4 space-y-2">
        {stepCounts.map((step, idx) => {
          const previousCount = idx === 0 ? step.count : stepCounts[idx - 1]?.count ?? 0;
          const rate = idx === 0 || previousCount === 0 ? 100 : Math.min(100, Math.round((step.count / previousCount) * 100));
          return (
            <li key={step.id} className="text-xs">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/5 font-mono text-[10px] text-zinc-500">{idx + 1}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-zinc-300">{step.eventName}</span>
                <span className="tabular-nums text-zinc-500">{step.count.toLocaleString()}</span>
              </div>
              <div className="ml-7 mt-1 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                <div className="h-full rounded-full bg-cyan-400" style={{ width: `${rate}%` }} />
              </div>
            </li>
          );
        })}
      </ol>
      {issues.length > 0 ? (
        <div className="mt-4 rounded-lg border border-white/[0.06] bg-black/20 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Diagnostics</p>
          <ul className="mt-2 space-y-1.5 text-xs text-zinc-400">
            {issues.map((issue) => (
              <li key={issue} className="flex gap-2">
                <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-amber-300/70" />
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

interface FunnelEditorProps {
  funnel: Funnel;
  saving: boolean;
  onChange: (f: Funnel) => void;
  onCancel: () => void;
  onSave: () => void;
}

function FunnelEditor({ funnel, saving, onChange, onCancel, onSave }: FunnelEditorProps) {
  function updateStep(id: string, eventName: string) {
    onChange({ ...funnel, steps: funnel.steps.map((s) => (s.id === id ? { ...s, eventName } : s)) });
  }
  function addStep() {
    onChange({ ...funnel, steps: [...funnel.steps, { id: generateId(), eventName: '' }] });
  }
  function removeStep(id: string) {
    onChange({ ...funnel, steps: funnel.steps.filter((s) => s.id !== id) });
  }
  function moveStep(from: number, to: number) {
    if (to < 0 || to >= funnel.steps.length) return;
    const next = [...funnel.steps];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange({ ...funnel, steps: next });
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-white/[0.08] bg-zinc-950 p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Configure funnel</h2>
            <p className="mt-0.5 text-xs text-zinc-500">Define the sequence of events users move through.</p>
          </div>
          <button onClick={onCancel} className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-300">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Name</label>
            <input
              type="text"
              value={funnel.name}
              onChange={(e) => onChange({ ...funnel, name: e.target.value })}
              placeholder="e.g. Signup conversion"
              className="mt-1.5 w-full rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-cyan-400/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Steps</label>
            <ol className="mt-1.5 space-y-1.5">
              {funnel.steps.map((step, idx) => (
                <li key={step.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveStep(idx, idx - 1)}
                    disabled={idx === 0}
                    className="text-zinc-600 hover:text-zinc-300 disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <GripVertical className="h-3.5 w-3.5" />
                  </button>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/5 font-mono text-[10px] text-zinc-400">{idx + 1}</span>
                  <input
                    type="text"
                    value={step.eventName}
                    onChange={(e) => updateStep(step.id, e.target.value)}
                    placeholder="event_name"
                    className="flex-1 rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-cyan-400/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeStep(step.id)}
                    disabled={funnel.steps.length <= 1}
                    className="rounded-md p-1 text-zinc-600 transition-colors hover:bg-red-400/5 hover:text-red-400 disabled:opacity-30"
                    aria-label="Remove step"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={addStep}
              className="mt-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-300"
            >
              <Plus className="h-3 w-3" />
              Add step
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button onClick={onCancel} className="rounded-md px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200">
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || !funnel.name.trim() || funnel.steps.every((s) => !s.eventName.trim())}
            className="rounded-md bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-400/15 disabled:opacity-40 disabled:hover:bg-cyan-400/10"
          >
            {saving ? 'Saving…' : 'Save funnel'}
          </button>
        </div>
      </div>
    </div>
  );
}
