'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  applyThemePreference,
  THEME_PREFERENCE_STORAGE_KEY,
  type ThemePreference,
} from '@/lib/theme-preference';

function readInitialTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem(THEME_PREFERENCE_STORAGE_KEY);
  return stored === 'light' || stored === 'dark' ? stored : 'dark';
}

export function UserPreferencesPanel() {
  const [theme, setTheme] = useState<ThemePreference>('dark');

  useEffect(() => {
    const initial = readInitialTheme();
    setTheme(initial);
    applyThemePreference(initial);
  }, []);

  function updateTheme(nextTheme: ThemePreference) {
    setTheme(nextTheme);
    window.localStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, nextTheme);
    applyThemePreference(nextTheme);
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <section className="rounded-xl border dashboard-card dashboard-card-quiet p-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Appearance</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Choose how SignalSplash should render on this device.
          </p>
        </div>

        <div className="mt-5 grid gap-3">
          <button
            type="button"
            onClick={() => updateTheme('dark')}
            className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors ${
              theme === 'dark'
                ? 'border-cyan-400/30 bg-cyan-400/10 text-white'
                : 'border-white/10 bg-black/20 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-cyan-300 ring-1 ring-white/10">
              <Moon className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-medium">Dark mode</span>
              <span className="mt-0.5 block text-xs text-zinc-500">Dense contrast for dashboard work.</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => updateTheme('light')}
            className={`flex items-center gap-3 rounded-lg border px-3 py-3 text-left transition-colors ${
              theme === 'light'
                ? 'border-cyan-400/30 bg-cyan-400/10 text-white'
                : 'border-white/10 bg-black/20 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-amber-500 ring-1 ring-zinc-200">
              <Sun className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-medium">Light mode</span>
              <span className="mt-0.5 block text-xs text-zinc-500">A brighter interface preference.</span>
            </span>
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border dashboard-card dashboard-card-quiet">
        <div className="border-b border-white/10 px-5 py-4">
          <h2 className="text-sm font-semibold text-white">Theme preview</h2>
          <p className="mt-1 text-sm text-zinc-500">Same dashboard components split between light and dark surfaces.</p>
        </div>
        <ThemeSplitPreview />
      </section>
    </div>
  );
}

function ThemeSplitPreview() {
  return (
    <div className="relative min-h-96 overflow-hidden">
      <div className="absolute inset-0 bg-zinc-100" />
      <div
        className="absolute inset-0 bg-zinc-950"
        style={{ clipPath: 'polygon(44% 0, 100% 0, 100% 100%, 56% 100%)' }}
      />
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 rotate-12 bg-white/35 shadow-lg" />

      <div className="relative grid min-h-96 grid-cols-2 gap-6 p-6">
        <PreviewSide tone="light" />
        <PreviewSide tone="dark" />
      </div>
    </div>
  );
}

function PreviewSide({ tone }: { tone: 'light' | 'dark' }) {
  const isDark = tone === 'dark';
  return (
    <div className={`flex flex-col gap-4 rounded-xl border p-4 ${
      isDark
        ? 'border-white/10 bg-zinc-950/70 text-white'
        : 'border-zinc-200 bg-white/75 text-zinc-950'
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <p className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>
            {isDark ? 'Dark' : 'Light'}
          </p>
          <p className="mt-1 text-sm font-semibold">Overview</p>
        </div>
        <div className={`rounded-lg px-2 py-1 text-xs ${
          isDark ? 'bg-cyan-400/10 text-cyan-300' : 'bg-cyan-100 text-cyan-700'
        }`}>
          7d
        </div>
      </div>

      <div className="grid gap-3">
        {[
          ['Page views', '14.2k'],
          ['Visitors', '8.6k'],
          ['Bounce', '41%'],
        ].map(([label, value]) => (
          <div key={label} className={`rounded-lg border p-3 ${
            isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-zinc-50'
          }`}>
            <p className={`text-xs ${isDark ? 'text-zinc-500' : 'text-zinc-500'}`}>{label}</p>
            <p className="mt-1 text-lg font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className={`mt-auto h-20 rounded-lg border p-3 ${
        isDark ? 'border-white/10 bg-black/25' : 'border-zinc-200 bg-white'
      }`}>
        <div className="flex h-full items-end gap-1.5">
          {[32, 48, 36, 62, 50, 74, 58].map((height, index) => (
            <div
              key={index}
              className={isDark ? 'bg-cyan-300/70' : 'bg-cyan-500/70'}
              style={{ height: `${height}%`, width: '100%', borderRadius: 4 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
