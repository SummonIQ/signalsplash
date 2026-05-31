import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DashboardPage } from '@/components/dashboard-page';
import { UserPreferencesPanel } from '@/components/user-preferences-panel';
import { getCurrentUser } from '@/lib/auth/current-user';

export const metadata: Metadata = {
  title: 'User Settings — SignalSplash',
};

export default async function PreferencesPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <DashboardPage
      title="User settings"
      description="Manage preferences for your SignalSplash workspace experience."
    >
      <UserPreferencesPanel />
    </DashboardPage>
  );
}
