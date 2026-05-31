'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

export function AuditRecheckButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [spin, setSpin] = useState(false);

  const onClick = () => {
    setSpin(true);
    startTransition(() => {
      router.refresh();
    });
    setTimeout(() => setSpin(false), 600);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isPending}
      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-white/[0.15] hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
    >
      <RefreshCw className={`h-3 w-3 ${isPending || spin ? 'animate-spin' : ''}`} />
      {isPending ? 'Rechecking…' : 'Recheck'}
    </button>
  );
}
