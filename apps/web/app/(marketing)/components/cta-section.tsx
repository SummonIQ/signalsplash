'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function CtaSection() {
  return (
    <section className=" px-6">
      <div className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-cyan-400/10 via-violet-500/5 to-transparent p-12 text-center ring-1 ring-inset ring-white/10">
          {/* Background effect */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="absolute bottom-0 right-0 h-48 w-48 rounded-full bg-violet-500/10 blur-3xl" />
          </div>

          <div className="relative">
            <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Start tracking in{' '}
              <span className="gradient-text">under 5 minutes</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-400">
              Join hundreds of teams using SignalSplash to understand their users,
              measure their products, and ship faster with confidence.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/signup"
                className="group inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-8 py-3.5 text-base font-semibold text-zinc-900 transition-all hover:bg-cyan-300 hover:shadow-[0_0_32px_rgba(34,211,238,0.4)]"
              >
                Get started free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="https://docs.signalsplash.com"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-8 py-3.5 text-base font-medium text-white hover:bg-white/10"
              >
                Read the docs
              </Link>
            </div>

            <p className="mt-5 text-sm text-zinc-600">
              No credit card · 14-day free trial · Cancel anytime
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
