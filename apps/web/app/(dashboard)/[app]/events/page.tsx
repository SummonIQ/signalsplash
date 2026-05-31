import type { Metadata } from 'next';
import { parseAllAppParam, parseTimeframeParam, timeframeToRange } from '@/lib/dashboard/params';
import { EventsContent } from './events-content';

export const metadata: Metadata = { title: 'Events — SignalSplash' };

interface PageProps {
  params: Promise<{ app: string }>;
  searchParams: Promise<{ tf?: string; env?: string }>;
}

export default async function EventsPage({ params, searchParams }: PageProps) {
  const [routeParams, sp] = await Promise.all([params, searchParams]);
  const app = parseAllAppParam(routeParams.app);
  const appId = app.id === '__all__' ? null : app.id;
  const tf = parseTimeframeParam(sp.tf, '1d');
  const { from, to } = timeframeToRange(tf);

  return (
    <EventsContent
      appId={appId}
      appName={app.name}
      isAllProjects={app.id === '__all__'}
      from={from}
      to={to}
    />
  );
}
