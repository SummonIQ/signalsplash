'use client';

import { useState, useEffect, useRef } from 'react';

const tabs = [
  {
    label: 'Next.js',
    code: `// app/layout.tsx
import { AnalyticsProvider } from '@summoniq/signalsplash-client-sdk/react';

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <AnalyticsProvider
          appId="your-app-id"
          trackPageViews
          trackWebVitals
          trackClicks
        >
          {children}
        </AnalyticsProvider>
      </body>
    </html>
  );
}`,
  },
  {
    label: 'Track Events',
    code: `// Anywhere in your app
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

export function CheckoutButton() {
  const analytics = useAnalytics();

  const handleClick = () => {
    analytics.track('checkout_started', {
      plan: 'pro',
      price: 49,
      currency: 'USD',
    });
  };

  return <button onClick={handleClick}>Upgrade to Pro</button>;
}`,
  },
  {
    label: 'Identify Users',
    code: `// After login
import { useAnalytics } from '@summoniq/signalsplash-client-sdk/react';

export function useAuthEffect(user) {
  const analytics = useAnalytics();

  useEffect(() => {
    if (user) {
      analytics.identify(user.id, {
        email: user.email,
        name: user.name,
        plan: user.plan,
        createdAt: user.createdAt,
      });
    }
  }, [user]);
}`,
  },
  {
    label: 'Vanilla JS',
    code: `// Works anywhere — no framework required
import { AnalyticsClient } from '@summoniq/signalsplash-client-sdk';

const analytics = new AnalyticsClient({
  appId: 'your-app-id',
  trackPageViews: true,
  trackWebVitals: true,
});

// Page view is auto-tracked on init.
// Fire custom events anywhere:
analytics.track('video_played', {
  videoId: 'abc123',
  duration: 240,
});`,
  },
];

type Token = { text: string; color?: string; fontStyle?: string; fontWeight?: string };

const KEYWORDS = new Set(['import','export','from','const','let','var','function','return','if','default','async','await','useEffect']);
const SPECIAL = new Set(['analytics','AnalyticsProvider','AnalyticsClient','useAnalytics']);
const LITERALS = new Set(['true','false','null','undefined']);

function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  // State tracking for JSX context
  let afterLt = false;      // just saw <, next identifier is a tag name
  let afterSlashLt = false; // just saw </, next identifier is closing tag name
  let inJsxTag = false;     // inside JSX open tag attrs (after tag name, before >)

  const re = /(\/\/[^\n]*)|((?:'[^'\\]*(?:\\.[^'\\]*)*')|(?:"[^"\\]*(?:\\.[^"\\]*)*"))|([A-Za-z_$][A-Za-z0-9_$]*)|\b(\d+)\b|([\s\S])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    if (m[1]) {
      tokens.push({ text: m[1], color: '#75715e', fontStyle: 'italic' });
      afterLt = afterSlashLt = inJsxTag = false;
    } else if (m[2]) {
      tokens.push({ text: m[2], color: '#e6db74' });
      afterLt = afterSlashLt = false;
    } else if (m[3]) {
      const isKey = code[re.lastIndex] === ':';
      if (afterLt || afterSlashLt) {
        // JSX tag name
        tokens.push({ text: m[3], color: '#f92672', fontWeight: '500' });
        if (afterLt) inJsxTag = true;
        afterLt = afterSlashLt = false;
      } else if (inJsxTag) {
        // JSX attribute (boolean prop or prop=value)
        tokens.push({ text: m[3], color: '#86efac' });
      } else if (SPECIAL.has(m[3])) {
        tokens.push({ text: m[3], color: '#22d3ee', fontWeight: '500' });
        afterLt = afterSlashLt = false;
      } else if (KEYWORDS.has(m[3])) {
        tokens.push({ text: m[3], color: '#a78bfa' });
        afterLt = afterSlashLt = false;
      } else if (isKey) {
        tokens.push({ text: m[3], color: '#86efac' });
      } else if (LITERALS.has(m[3])) {
        tokens.push({ text: m[3], color: '#ae81ff' });
      } else {
        tokens.push({ text: m[3] });
        afterLt = afterSlashLt = false;
      }
    } else if (m[4]) {
      tokens.push({ text: m[4], color: '#ae81ff' });
      afterLt = false;
    } else {
      const ch = m[0];
      if (ch === '<') {
        afterLt = true;
        afterSlashLt = false;
        tokens.push({ text: ch, color: '#75715e' });
      } else if (ch === '>') {
        inJsxTag = false;
        afterLt = false;
        tokens.push({ text: ch, color: '#75715e' });
      } else if (ch === '/' && afterLt) {
        afterLt = false;
        afterSlashLt = true;
        tokens.push({ text: ch, color: '#75715e' });
      } else if (ch === '{' || ch === '}') {
        tokens.push({ text: ch, color: '#f92672' });
        afterLt = false;
      } else if (ch === '(' || ch === ')') {
        tokens.push({ text: ch, color: '#f8f8f2' });
        afterLt = false;
      } else {
        if (ch !== ' ' && ch !== '\n') afterLt = false;
        tokens.push({ text: ch });
      }
    }
  }
  return tokens;
}

function CodeBlock({ code }: { code: string }) {
  const tokens = tokenize(code);
  return (
    <pre className="font-mono text-sm leading-relaxed text-zinc-300">
      {tokens.map((t, i) => (
        t.color || t.fontStyle || t.fontWeight
          ? <span key={i} style={{ color: t.color, fontStyle: t.fontStyle as never, fontWeight: t.fontWeight }}>{t.text}</span>
          : <span key={i}>{t.text}</span>
      ))}
    </pre>
  );
}

export function CodeSection() {
  const [active, setActive] = useState(0);
  const [displayed, setDisplayed] = useState(0);
  const [fading, setFading] = useState(false);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const [codeHeight, setCodeHeight] = useState<number | undefined>(undefined);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const codeInnerRef = useRef<HTMLDivElement>(null);

  // Measure height on mount
  useEffect(() => {
    if (codeInnerRef.current) {
      setCodeHeight(codeInnerRef.current.scrollHeight);
    }
  }, []);

  // Re-measure after content swap (displayed changes, DOM has updated)
  useEffect(() => {
    if (codeInnerRef.current) {
      setCodeHeight(codeInnerRef.current.scrollHeight);
    }
  }, [displayed]);

  // Slide indicator to active tab
  useEffect(() => {
    const el = tabRefs.current[active];
    if (el) {
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    }
  }, [active]);

  // Also measure on mount
  useEffect(() => {
    const el = tabRefs.current[0];
    if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
  }, []);

  const handleTabChange = (i: number) => {
    if (i === active || fading) return;
    setFading(true);
    setActive(i);
    setTimeout(() => {
      setDisplayed(i);
      setFading(false);
    }, 180);
  };

  return (
    <section className="py-28 px-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-14 text-center">
          <p className="mb-3 text-sm font-medium uppercase tracking-widest text-cyan-400">
            Dead simple integration
          </p>
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            A few lines to full observability
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-zinc-400">
            Works with every framework. Auto-tracks pages, clicks, and web vitals.
            Add custom events in seconds.
          </p>
        </div>

        <div className="gradient-border overflow-hidden rounded-2xl bg-[#0a0a0d] shadow-[0_0_60px_rgba(34,211,238,0.05)]">
          <div className="relative z-10">
            {/* Tab bar */}
            <div className="relative flex items-center gap-1 border-b border-white/[0.06] px-4 pt-3">
              <div className="mr-4 flex gap-1.5 pb-3">
                <span className="h-3 w-3 rounded-full bg-red-500/60" />
                <span className="h-3 w-3 rounded-full bg-yellow-500/60" />
                <span className="h-3 w-3 rounded-full bg-green-500/60" />
              </div>
              {tabs.map((tab, i) => (
                <button
                  key={tab.label}
                  ref={(el) => { tabRefs.current[i] = el; }}
                  onClick={() => handleTabChange(i)}
                  className={`rounded-t-md px-4 pb-3 text-sm font-medium transition-colors duration-200 ${
                    active === i ? 'text-cyan-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              {/* Sliding underline indicator */}
              {indicator && (
                <div
                  className="absolute bottom-0 h-0.5 bg-cyan-400 rounded-full"
                  style={{
                    left: indicator.left,
                    width: indicator.width,
                    transition: 'left 250ms cubic-bezier(0.4,0,0.2,1), width 250ms cubic-bezier(0.4,0,0.2,1)',
                  }}
                />
              )}
            </div>

            {/* Height-animated code area */}
            <div
              style={{
                height: codeHeight !== undefined ? codeHeight : 'auto',
                overflow: 'hidden',
                transition: 'height 280ms cubic-bezier(0.4,0,0.2,1)',
              }}
            >
              <div ref={codeInnerRef} className="overflow-x-auto p-6">
                <div
                  style={{
                    opacity: fading ? 0 : 1,
                    transform: fading ? 'translateY(4px)' : 'translateY(0)',
                    transition: 'opacity 180ms ease, transform 180ms ease',
                  }}
                >
                  <CodeBlock code={tabs[displayed].code} />
                </div>
              </div>
            </div>

            {/* Bottom bar */}
            <div className="flex items-center justify-between border-t border-white/[0.04] px-6 py-3">
              <div className="flex items-center gap-2 text-xs text-zinc-600">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                @summoniq/signalsplash-client-sdk · TypeScript · ESM + CJS
              </div>
              <span className="text-xs text-zinc-600">~7.8KB gzip</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
