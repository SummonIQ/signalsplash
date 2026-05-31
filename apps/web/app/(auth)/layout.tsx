import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#09090b]">
      {/* Left — branding panel (fills left side, content centered as a block) */}
      <div className="relative hidden flex-1 items-center justify-center overflow-hidden border-r border-white/[0.06] bg-white/[0.015] lg:flex">
        {/* Background glow */}
        <div className="pointer-events-none absolute -left-32 -top-32 h-[500px] w-[500px] rounded-full bg-cyan-400/[0.04] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-[400px] w-[400px] rounded-full bg-amber-400/[0.04] blur-3xl" />

        <div className="relative z-10 flex w-full max-w-md flex-col items-start gap-10 px-10 py-10">
          <Link href="/">
            <Image
              src="/logos/horizontal-logo-white-text-transparent.svg"
              alt="SignalSplash"
              width={1144}
              height={212}
              className="h-9 w-auto"
            />
          </Link>

          <div>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
              Understand your users.<br />Ship with confidence.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Web analytics, user tracking, and product events — all in one seamless platform. No infrastructure to manage.
            </p>
            <ul className="mt-6 space-y-2.5">
              {[
                'Real-time event stream',
                'Session replays & funnels',
                'Core Web Vitals monitoring',
                'Google Search Console integration',
              ].map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm text-zinc-400">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400/10 text-cyan-400">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-zinc-600">© {new Date().getFullYear()} SignalSplash</p>
        </div>
      </div>

      {/* Right — form */}
      <div className="flex w-full flex-col items-center justify-center px-6 py-10 lg:w-[580px] lg:shrink-0">
        {/* Mobile logo */}
        <div className="mb-8 lg:hidden">
          <Link href="/">
            <Image
              src="/logos/horizontal-logo-white-text-transparent.svg"
              alt="SignalSplash"
              width={1144}
              height={212}
              className="h-9 w-auto"
            />
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}
