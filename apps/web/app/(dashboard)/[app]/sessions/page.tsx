import type { Metadata } from 'next';
import { DashboardPage } from '@/components/dashboard-page';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { getSessions } from '@/lib/analytics/storage';
import { SessionsTable } from '@/components/sessions-table';

export const metadata: Metadata = { title: 'Sessions — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function SessionsPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);

  const appId = app.id === '__all__' ? null : app.id;
  const { sessions } = await getSessions(appId, from, to, 50, 0);

  return (
    <DashboardPage
      title="Sessions"
      description={`Recent user sessions · ${app.name}`}
    >
      <SessionsTable sessions={sessions} isAllProjects={app.id === '__all__'} />
    </DashboardPage>
  );
}
