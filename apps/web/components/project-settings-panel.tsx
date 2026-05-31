'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';

import { ConfirmationModal } from '@/components/confirmation-modal';
import type { AppConfig } from '@/lib/dashboard/apps';
import { ALL_APPS_ID } from '@/lib/dashboard/apps';

const PROJECT_PREFERENCE_EVENT = 'signalsplash:project-preference';

interface ProjectSettingsPanelProps {
  app: AppConfig;
  initialDisplayName?: string | null;
  initialDeletedAt?: string | null;
}

export function ProjectSettingsPanel({
  app,
  initialDisplayName,
  initialDeletedAt,
}: ProjectSettingsPanelProps) {
  const router = useRouter();
  const isAllProjects = app.id === ALL_APPS_ID;
  const [displayName, setDisplayName] = useState(initialDisplayName ?? app.name);
  const [deletedAt, setDeletedAt] = useState<string | null>(initialDeletedAt ?? null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveName() {
    if (isAllProjects) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch('/api/project-preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: app.id, displayName }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error ?? 'Could not rename project.');
      setDeletedAt(payload.preference.deletedAt);
      setDisplayName(payload.preference.displayName ?? app.name);
      window.dispatchEvent(new CustomEvent(PROJECT_PREFERENCE_EVENT, { detail: payload.preference }));
      setMessage('Project name saved.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename project.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteProject() {
    if (isAllProjects) return;

    setDeleting(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(`/api/project-preferences?appId=${encodeURIComponent(app.id)}`, {
        method: 'DELETE',
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error ?? 'Could not delete project.');
      setDeletedAt(payload.preference.deletedAt);
      setDeleteModalOpen(false);
      window.dispatchEvent(new CustomEvent(PROJECT_PREFERENCE_EVENT, { detail: payload.preference }));
      router.replace('/all/overview');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete project.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="rounded-xl border dashboard-card dashboard-card-quiet p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Project settings</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Rename the current project or remove it from your project list.
            </p>
          </div>
          {deletedAt && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Removed
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-4">
          <label className="block">
            <span className="text-xs uppercase tracking-widest text-zinc-500">Project name</span>
            <input
              value={displayName}
              disabled={isAllProjects || !!deletedAt}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-white/[0.08] bg-black/25 px-3 py-2 text-sm text-white outline-none transition-colors placeholder:text-zinc-700 focus:border-white/20 disabled:cursor-not-allowed disabled:opacity-55"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-widest text-zinc-500">Project ID</p>
              <p className="mt-1 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 font-mono text-xs text-zinc-300">
                {app.id}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-zinc-500">Domain</p>
              <p className="mt-1 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 text-xs text-zinc-300">
                {app.domains.join(' · ')}
              </p>
            </div>
          </div>

          {message && <p className="text-sm text-emerald-400">{message}</p>}
          {error && <p className="text-sm text-rose-400">{error}</p>}

          <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-4 sm:flex-row">
            <button
              type="button"
              disabled={isAllProjects || !!deletedAt || saving || displayName.trim().length === 0}
              onClick={saveName}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.05] px-3 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save name'}
            </button>
            <button
              type="button"
              disabled={isAllProjects || !!deletedAt || deleting}
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-sm font-medium text-rose-300 transition-colors hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Deleting...' : 'Delete project'}
            </button>
          </div>
        </div>
      </div>
      <ConfirmationModal
        open={deleteModalOpen}
        title="Delete project?"
        description={`Remove ${displayName || app.name} from your project list. Analytics data is not deleted.`}
        confirmLabel="Delete project"
        destructive
        loading={deleting}
        onConfirm={deleteProject}
        onClose={() => {
          if (!deleting) setDeleteModalOpen(false);
        }}
      />
    </>
  );
}
