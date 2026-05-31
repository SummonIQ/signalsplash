import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ApiKeysPanel } from '@/components/api-keys-panel';
import { DashboardPage } from '@/components/dashboard-page';
import { ProjectSettingsPanel } from '@/components/project-settings-panel';
import { getCurrentUser } from '@/lib/auth/current-user';
import { hasProAccess, planLabel } from '@/lib/billing/plans';
import { ALL_APPS_ID } from '@/lib/dashboard/apps';
import { getProjectPreference } from '@/lib/dashboard/project-preferences';
import { parseAllAppParam } from '@/lib/dashboard/params';

export const metadata: Metadata = {
  title: 'Settings — SignalSplash',
};

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ app: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  const routeParams = await params;
  const app = parseAllAppParam(routeParams.app);
  const projectPreference =
    app.id === ALL_APPS_ID ? null : await getProjectPreference(user.id, app.id);

  return (
    <DashboardPage
      title="Settings"
      description="Manage project details, account profile, and Pro API access."
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
        <div className="space-y-5">
          <ProjectSettingsPanel
            app={app}
            initialDisplayName={projectPreference?.displayName}
            initialDeletedAt={projectPreference?.deletedAt}
          />

          <div className="rounded-xl border dashboard-card dashboard-card-quiet p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">Account</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Your SignalSplash login and billing identity.
                </p>
              </div>
            </div>

            <dl className="mt-5 grid gap-4">
              <div>
                <dt className="text-xs uppercase tracking-widest text-zinc-500">Name</dt>
                <dd className="mt-1 text-sm text-white">{user.name}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-widest text-zinc-500">Email</dt>
                <dd className="mt-1 text-sm text-white">{user.email}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border dashboard-card dashboard-card-quiet p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Plan</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Your current access level and API availability.
                </p>
              </div>
              <span className="inline-flex w-fit items-center rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-xs font-medium text-cyan-300">
                {planLabel(user)}
              </span>
            </div>

            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-widest text-zinc-500">Current plan</dt>
                <dd className="mt-1 text-sm text-white">{planLabel(user)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-widest text-zinc-500">Pro access</dt>
                <dd className="mt-1 text-sm text-white">{hasProAccess(user) ? 'Enabled' : 'Not enabled'}</dd>
              </div>
            </dl>
          </div>
        </div>

        <ApiKeysPanel />
      </div>
    </DashboardPage>
  );
}
