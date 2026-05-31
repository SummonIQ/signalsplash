import { redirect } from 'next/navigation';

interface PageProps {
  params: Promise<{ app: string }>;
}

export default async function AppRoot({ params }: PageProps) {
  const { app } = await params;
  redirect(`/${app}/overview`);
}
