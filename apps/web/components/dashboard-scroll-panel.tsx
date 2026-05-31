import type { ReactNode } from 'react';
import { ScrollShadow } from '@/components/scroll-shadow';

export function DashboardScrollPanel({ children }: { children: ReactNode }) {
  return (
    <ScrollShadow
      axes="both"
      size="md"
      className="h-full min-w-0 rounded-xl border border-x-0 border-t-zinc-700/75 border-b-zinc-950/80 bg-gradient-to-br from-zinc-800/45 via-zinc-900/60 to-zinc-950/80"
      scrollClassName="h-full min-w-0"
    >
      {children}
    </ScrollShadow>
  );
}
