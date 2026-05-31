'use client';

import { useUpdateParam } from '@/lib/dashboard/use-update-param';

export function EnvSelector({ currentEnv }: { currentEnv: string }) {
  const updateParam = useUpdateParam();

  return (
    <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1">
      {(['prod', 'test'] as const).map((env) => (
        <button
          key={env}
          onClick={() => updateParam('env', env)}
          className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-all ${
            currentEnv === env ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          {env}
        </button>
      ))}
    </div>
  );
}
