import type { Metadata } from 'next';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { UsersContent } from './users-content';

export const metadata: Metadata = { title: 'Users — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function UsersPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);
  const appId = app.id === '__all__' ? 'signalsplash' : app.id;

  return <UsersContent appId={appId} appSlug={routeParams.app} appName={app.name} from={from} to={to} />;
}
