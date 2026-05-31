'use client';

import { CirclePlus, Target, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DashboardPage } from '@/components/dashboard-page';

type GoalKind = 'event' | 'pageview';

interface Goal {
  id: string;
  appId: string;
  name: string;
  kind: GoalKind;
  match: string;
  target: number;
  conversions: number;
  description?: string | null;
  createdAt: number;
}

interface GoalsContentProps {
  appId: string | null;
  appName: string;
  from?: number;
  to?: number;
}

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

export function GoalsContent({ appId, appName, from, to }: GoalsContentProps) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const params = new URLSearchParams();
        if (appId) params.set('app', appId);
        if (from) params.set('from', String(from));
        if (to) params.set('to', String(to));
        const res = await fetch(`/api/goals?${params.toString()}`);
        const data = (await res.json()) as { goals?: Goal[] };
        if (!cancelled) {
          setGoals((data.goals ?? []).map((goal) => ({
            ...goal,
            target: Math.max(1, Math.floor(Number(goal.target ?? 10))),
            conversions: Math.max(0, Math.floor(Number(goal.conversions ?? 0))),
          })));
        }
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
      kind: 'event',
      match: '',
      target: 10,
      conversions: 0,
      description: '',
      createdAt: Date.now(),
    });
  }

  async function saveEditing() {
    if (!editing) return;
    if (!editing.name.trim() || !editing.match.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing),
      });
      if (!res.ok) return;
      setGoals((prev) => {
        const exists = prev.some((g) => g.id === editing.id);
        return exists ? prev.map((g) => (g.id === editing.id ? editing : g)) : [editing, ...prev];
      });
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  async function removeGoal(id: string) {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    await fetch(`/api/goals?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  return (
    <DashboardPage
      title="Goals"
      description={`Define what success looks like for ${appName}.`}
      actions={
        <button
          onClick={startNew}
          disabled={!appId}
          className="flex items-center gap-2 rounded-lg bg-cyan-400/10 pl-3 pr-4 py-2.5 text-sm font-medium text-cyan-300 transition-colors hover:bg-cyan-400/15 disabled:opacity-40"
        >
          <CirclePlus className="h-4 w-4" />
          New goal
        </button>
      }
    >
      {!appId ? (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
          <p className="text-sm text-zinc-400">Select a project to manage goals.</p>
        </div>
      ) : !loaded ? null : goals.length === 0 && !editing ? (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
          <p className="text-sm text-zinc-400">No goals defined yet.</p>
          <p className="mt-1 text-xs text-zinc-600">Create one to track conversions tied to a specific event or page.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={() => setEditing({ ...goal })}
              onRemove={() => removeGoal(goal.id)}
            />
          ))}
        </div>
      )}

      {editing && (
        <GoalEditor
          goal={editing}
          saving={saving}
          onChange={setEditing}
          onCancel={() => setEditing(null)}
          onSave={saveEditing}
        />
      )}
    </DashboardPage>
  );
}

function GoalCard({
  goal,
  onEdit,
  onRemove,
}: {
  goal: Goal;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const progress = Math.min(100, Math.round((goal.conversions / Math.max(goal.target, 1)) * 100));
  const remaining = Math.max(goal.target - goal.conversions, 0);
  const status = goal.conversions >= goal.target
    ? 'Target met'
    : goal.conversions === 0
      ? 'No conversions yet'
      : `${remaining.toLocaleString()} to target`;

  return (
    <div className="rounded-xl border dashboard-card dashboard-card-cyan p-4">
              <div className="flex items-start justify-between">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10">
                  <Target className="h-4 w-4 text-cyan-400" />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={onEdit}
                    className="rounded-md px-2 py-0.5 text-xs text-zinc-500 transition-colors hover:bg-white/5 hover:text-zinc-300"
                  >
                    Edit
                  </button>
                  <button
                    onClick={onRemove}
                    className="rounded-md p-1 text-zinc-600 transition-colors hover:bg-red-400/5 hover:text-red-400"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <h3 className="mt-3 truncate text-sm font-semibold text-white">{goal.name}</h3>
              {goal.description && (
                <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{goal.description}</p>
              )}
              <div className="mt-3 flex items-center gap-2">
                <span className="rounded border border-white/[0.06] bg-white/[0.02] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-zinc-500">
                  {goal.kind === 'pageview' ? 'Page' : 'Event'}
                </span>
                <span className="truncate font-mono text-[11px] text-zinc-400">{goal.match}</span>
              </div>
              <div className="mt-2 inline-flex rounded border border-cyan-400/10 bg-cyan-400/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-cyan-300">
                Target {goal.target.toLocaleString()}
              </div>

              <div className="mt-4 border-t border-white/[0.04] pt-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl font-semibold tabular-nums text-white">
                      {goal.conversions.toLocaleString()}
                      <span className="text-sm font-medium text-zinc-600"> / {goal.target.toLocaleString()}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">{status}</p>
                  </div>
                  <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-xs font-medium text-zinc-300">
                    {progress}%
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                  <div
                    className="h-full rounded-full bg-cyan-400 transition-[width]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
  );
}

interface GoalEditorProps {
  goal: Goal;
  saving: boolean;
  onChange: (g: Goal) => void;
  onCancel: () => void;
  onSave: () => void;
}

function GoalEditor({ goal, saving, onChange, onCancel, onSave }: GoalEditorProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-white/[0.08] bg-zinc-950 p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Configure goal</h2>
            <p className="mt-0.5 text-xs text-zinc-500">A goal is a measurable user action that signals success.</p>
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
              value={goal.name}
              onChange={(e) => onChange({ ...goal, name: e.target.value })}
              placeholder="e.g. New paid subscription"
              className="mt-1.5 w-full rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-cyan-400/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Trigger</label>
            <div className="mt-1.5 inline-flex rounded-md border border-white/[0.08] bg-white/[0.02] p-0.5 text-xs">
              {(['event', 'pageview'] as GoalKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onChange({ ...goal, kind: k })}
                  className={`rounded-[5px] px-2.5 py-1 transition-colors ${
                    goal.kind === k ? 'bg-white/[0.06] text-zinc-200' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {k === 'event' ? 'Event' : 'Page view'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              {goal.kind === 'pageview' ? 'Path' : 'Event name'}
            </label>
            <input
              type="text"
              value={goal.match}
              onChange={(e) => onChange({ ...goal, match: e.target.value })}
              placeholder={goal.kind === 'pageview' ? '/checkout/success' : 'subscription_created'}
              className="mt-1.5 w-full rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-cyan-400/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Target count</label>
            <input
              type="number"
              min={1}
              step={1}
              value={goal.target}
              onChange={(e) => onChange({ ...goal, target: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
              className="mt-1.5 w-full rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-cyan-400/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Description (optional)</label>
            <textarea
              value={goal.description ?? ''}
              onChange={(e) => onChange({ ...goal, description: e.target.value })}
              rows={2}
              className="mt-1.5 w-full resize-none rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-cyan-400/40 focus:outline-none"
              placeholder="What does success mean here?"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button onClick={onCancel} className="rounded-md px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-200">
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || !goal.name.trim() || !goal.match.trim()}
            className="rounded-md bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-400/15 disabled:opacity-40 disabled:hover:bg-cyan-400/10"
          >
            {saving ? 'Saving…' : 'Save goal'}
          </button>
        </div>
      </div>
    </div>
  );
}
