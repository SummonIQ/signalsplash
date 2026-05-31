import type { ReactNode } from 'react';

function joinClasses(...classes: Array<string | undefined>) {
  return classes.filter(Boolean).join(' ');
}

export function DashboardPageContainer({ children }: { children: ReactNode }) {
  return (
    <div className="relative w-full px-6 pt-6 pb-8">
      {children}
    </div>
  );
}

export function DashboardPage({
  title,
  description,
  actions,
  before,
  children,
  className,
  descriptionClassName,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  before?: ReactNode;
  children: ReactNode;
  className?: string;
  descriptionClassName?: string;
}) {
  return (
    <div className={joinClasses('space-y-6', className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {before ? <div className="mb-4">{before}</div> : null}
          <h1 className="text-xl font-semibold leading-tight text-white">{title}</h1>
          {description ? (
            <p className={descriptionClassName ?? 'mt-0 text-sm text-zinc-500'}>
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}
