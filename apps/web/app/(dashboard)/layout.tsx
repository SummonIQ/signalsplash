import type { Metadata } from 'next';
import { Suspense } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DashboardPageControls } from '@/components/dashboard-header';
import { DashboardPageContainer } from '@/components/dashboard-page';
import { DashboardScrollPanel } from '@/components/dashboard-scroll-panel';
import { DashboardSidebar } from '@/components/dashboard-sidebar';
import { TimezoneSync } from '@/components/timezone-sync';
import { auth } from '@/lib/auth/server';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect('/login');
  }

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-900/50">
      <Suspense><TimezoneSync /></Suspense>
      <DashboardSidebar user={session.user} />
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden p-3 pl-0">
        <DashboardScrollPanel>
          <DashboardPageContainer>
            <DashboardPageControls />
            {children}
          </DashboardPageContainer>
        </DashboardScrollPanel>
      </main>
    </div>
  );
}
