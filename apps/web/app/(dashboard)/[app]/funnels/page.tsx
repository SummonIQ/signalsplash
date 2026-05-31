import type { Metadata } from 'next';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { FunnelsContent } from './funnels-content';

export const metadata: Metadata = { title: 'Funnels — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string }>;
}

export default async function FunnelsPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const appId = app.id === '__all__' ? null : app.id;
  const timeframe = parseTimeframeParam(sp.tf);
  const { from, to } = timeframeToRange(timeframe);

  return <FunnelsContent appId={appId} appName={app.name} from={from} to={to} />;
}
