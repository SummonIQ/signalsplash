import { Suspense } from 'react';
import type { Metadata } from 'next';
import SearchPageClient from './page-client';

export const metadata: Metadata = { title: 'Searches — SignalSplash' };

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-white/[0.02]" />}>
      <SearchPageClient />
    </Suspense>
  );
}
