import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export function ProseLayout({
  children,
  backHref,
  backLabel,
}: {
  children: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main className="mx-auto max-w-7xl px-6 pb-32 pt-36 text-zinc-300">
      {backHref ? (
        <Link
          href={backHref}
          className="mb-8 inline-flex items-center gap-1.5 text-sm text-zinc-500 transition-colors hover:text-zinc-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel ?? 'Back'}
        </Link>
      ) : null}
      {children}
    </main>
  );
}

export function ProseH1({ children }: { children: React.ReactNode }) {
  return <h1 className="mb-3 text-3xl font-bold text-white">{children}</h1>;
}

export function ProseH2({ children, id }: { children: React.ReactNode; id?: string }) {
  return <h2 id={id} className="mb-3 mt-10 text-xl font-semibold text-white">{children}</h2>;
}

export function ProseP({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 leading-relaxed text-zinc-400">{children}</p>;
}

export function ProseUl({ children }: { children: React.ReactNode }) {
  return <ul className="mb-4 space-y-1.5 pl-5">{children}</ul>;
}

export function ProseLi({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-zinc-400">
      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-600" />
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

export function ProseMeta({ date }: { date: string }) {
  return <p className="mb-10 text-sm text-zinc-600">Last updated: {date}</p>;
}
