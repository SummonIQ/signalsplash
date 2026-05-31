'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { Activity, CreditCard, FileSearch, Filter, Globe, HelpCircle, LayoutDashboard, Lightbulb, LogOut, MousePointerClick, Newspaper, Search, Settings, Share2, Target, Users } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';
import { useSession, signOut } from '@/lib/auth/client';
import { ALL_APPS_SLUG, parseAllAppParam } from '@/lib/dashboard/params';
import { AppSelector } from './app-selector';

const NAV_GROUPS = [
  {
    label: null,
    items: [
      { href: '/overview', icon: LayoutDashboard, label: 'Overview' },
    ],
  },
  {
    label: 'Acquisition',
    items: [
      { href: '/sources', icon: Share2, label: 'Sources' },
      { href: '/searches', icon: Search, label: 'Searches' },
      { href: '/seo', icon: FileSearch, label: 'SEO' },
    ],
  },
  {
    label: 'Behavior',
    items: [
      { href: '/sessions', icon: Activity, label: 'Sessions' },
      { href: '/events', icon: MousePointerClick, label: 'Events' },
    ],
  },
  {
    label: 'Audience',
    items: [
      { href: '/users', icon: Users, label: 'Users' },
    ],
  },
  {
    label: 'Goals',
    items: [
      { href: '/funnels', icon: Filter, label: 'Funnels' },
      { href: '/goals', icon: Target, label: 'Goals' },
    ],
  },
  {
    label: 'Optimize',
    items: [
      { href: '/web-vitals', icon: Globe, label: 'Web Vitals' },
      { href: '/audit', icon: Lightbulb, label: 'Tracking Audit' },
    ],
  },
  {
    label: 'Manage',
    items: [
      { href: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

const PERSISTENT_PARAMS = ['tf', 'tz'];

interface SidebarUser {
  name?: string | null;
  email?: string | null;
}

function SidebarControls() {
  const routeParams = useParams<{ app?: string }>();
  const app = parseAllAppParam(routeParams?.app);

  return (
    <div className="relative z-30 px-4 pt-2 pb-4">
      <AppSelector
        currentAppId={app.id}
        className="w-full justify-between px-3 py-1.5"
        menuClassName="right-0 w-full"
      />
    </div>
  );
}

function SidebarNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeParams = useParams<{ app?: string }>();
  const appSlug = routeParams?.app ?? ALL_APPS_SLUG;

  function navHref(base: string) {
    const params = new URLSearchParams();
    for (const key of PERSISTENT_PARAMS) {
      const val = searchParams.get(key);
      if (val) params.set(key, val);
    }
    const qs = params.toString();
    const href = `/${appSlug}${base}`;
    return qs ? `${href}?${qs}` : href;
  }

  return (
    <nav className="relative z-0 flex-1 overflow-y-auto">
      <div className="px-4 pt-0 pb-4">
        <div>
          {NAV_GROUPS.map((group, gi) => (
            <div key={gi} className={gi > 0 ? 'mt-4' : ''}>
              {group.label && (
                <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-widest text-zinc-600">{group.label}</p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isExternal = 'external' in item && item.external === true;
                  const fullHref = isExternal ? item.href : `/${appSlug}${item.href}`;
                  const href = isExternal ? item.href : navHref(item.href);
                  const active = pathname === fullHref || pathname.startsWith(fullHref + '/');
                  return (
                    <li key={item.href}>
                      <Link
                        href={href}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all ${
                          active
                          ? 'bg-cyan-400/10 text-cyan-300'
                          : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                      }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-400' : 'text-zinc-500'}`} />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}

function UserMenu({ initialUser }: { initialUser?: SidebarUser | null }) {
  const { track } = useAnalytics();
  const { data: session, isPending } = useSession();
  const routeParams = useParams<{ app?: string }>();
  const appSlug = routeParams?.app ?? ALL_APPS_SLUG;
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const user = session?.user ?? initialUser ?? null;
  const name = user?.name || user?.email || null;
  const initials = name
    ? name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';
  const showUserMenu = mounted && (!isPending || !!user) && !!user;

  return (
    <div className="border-t border-white/10 p-3">
      {showUserMenu && (
        <div className="relative">
          <button
            onClick={() => setOpen(!open)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-400 transition-all hover:bg-white/5 hover:text-zinc-200"
          >
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 text-xs font-bold text-cyan-400">
              {initials}
            </div>
            <div className="min-w-0 flex-1 text-left">
              <div className="truncate text-xs text-zinc-200">{name}</div>
              <div className="truncate text-xs text-zinc-500">{user.email}</div>
            </div>
          </button>

          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute bottom-full left-0 right-0 z-20 mb-1 rounded-lg border border-x-0 border-t-zinc-700/75 border-b-zinc-950/80 bg-gradient-to-br from-zinc-800/80 via-zinc-900/80 to-zinc-950/80 py-1 shadow-xl backdrop-blur-2xl">
                <div className="px-3 py-2 border-b border-white/10">
                  <p className="text-xs font-medium text-white truncate">{name}</p>
                  <p className="text-xs text-zinc-500 truncate">{user.email}</p>
                </div>
                <Link
                  href={`/${appSlug}/preferences`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Settings
                </Link>
                <Link
                  href={`/${appSlug}/billing`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 transition-colors"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Billing
                </Link>
                <div className="my-1 border-t border-white/10" />
                <Link
                  href="/help"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 transition-colors"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Help
                </Link>
                <button
                  onClick={() => {
                    track('dashboard_signout');
                    signOut({ fetchOptions: { onSuccess: () => { window.location.href = '/login'; } } });
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-400/5 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function DashboardSidebar({ user }: { user?: SidebarUser | null }) {
  return (
    <aside className="flex w-64 shrink-0 flex-col bg-transparent">
      <div className="px-4 pt-5 pb-3">
        <Link href="/" className="flex items-center pl-2 pr-1">
          <Image
            src="/logos/horizontal-logo-white-text-transparent.svg"
            alt="SignalSplash"
            width={1225}
            height={300}
            className="h-5 w-auto"
            priority
            loading="eager"
          />
        </Link>
      </div>

      <SidebarControls />

      <Suspense fallback={<div className="flex-1" />}>
        <SidebarNav />
      </Suspense>

      <Suspense fallback={<div className="h-20" />}>
        <UserMenu initialUser={user} />
      </Suspense>
    </aside>
  );
}
