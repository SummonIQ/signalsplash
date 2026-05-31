'use client';

import SummonFlow from '@summoniq/summonflow-client-sdk';
import { Activity, Circle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface RealtimeEvent {
  id: string;
  type: string;
  name?: string;
  appId: string;
  path?: string;
  receivedAt: number;
}

const MAX_EVENTS = 25;

export function RealtimeFeedWidget({ appId }: { appId: string }) {
  const [events, setEvents] = useState<RealtimeEvent[]>([]);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'unconfigured'>('connecting');
  const counterRef = useRef(0);

  useEffect(() => {
    const wsHost = process.env.NEXT_PUBLIC_SUMMON_STREAM_WS_HOST;
    const appKey = process.env.NEXT_PUBLIC_SUMMON_STREAM_APP_KEY;
    const wsPort = Number(process.env.NEXT_PUBLIC_SUMMON_STREAM_WSS_PORT ?? '443');
    const forceTLS = process.env.NEXT_PUBLIC_SUMMON_STREAM_FORCE_TLS !== 'false';

    if (!wsHost || !appKey) {
      setStatus('unconfigured');
      return;
    }

    const stream = new SummonFlow(appKey, {
      wsHost,
      wsPort,
      forceTLS,
      channelAuthorization: { endpoint: '/api/realtime/auth' },
    });

    stream.connection.bind('connected', () => setStatus('connected'));
    stream.connection.bind('disconnected', () => setStatus('disconnected'));
    stream.connection.bind('error', () => setStatus('disconnected'));

    const channelName = appId === '__all__' ? 'private-analytics-all' : `private-analytics-${appId}`;
    const channel = stream.subscribe(channelName);

    channel.bind('analytics.events', (payload: unknown) => {
      if (!payload || typeof payload !== 'object') return;
      const data = payload as { appId?: string; events?: Array<{ id?: string; type?: string; name?: string; context?: { page?: { path?: string } } }> };
      const incoming = (data.events ?? []).map((ev) => ({
        id: ev.id ?? `${Date.now()}-${counterRef.current++}`,
        type: ev.type ?? 'unknown',
        name: ev.name,
        appId: data.appId ?? appId,
        path: ev.context?.page?.path,
        receivedAt: Date.now(),
      }));
      if (incoming.length === 0) return;
      setEvents((current) => [...incoming, ...current].slice(0, MAX_EVENTS));
    });

    return () => {
      try { stream.unsubscribe(channelName); } catch {}
      try { stream.disconnect?.(); } catch {}
    };
  }, [appId]);

  const statusDot =
    status === 'connected' ? 'fill-emerald-400 text-emerald-400' :
    status === 'connecting' ? 'fill-amber-400 text-amber-400 animate-pulse' :
    status === 'unconfigured' ? 'fill-zinc-500 text-zinc-500' :
    'fill-rose-400 text-rose-400';

  const statusLabel =
    status === 'connected' ? 'live' :
    status === 'connecting' ? 'connecting' :
    status === 'unconfigured' ? 'not configured' :
    'disconnected';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.04] px-4 py-2">
        <div className="flex items-center gap-2">
          <Circle className={`h-2 w-2 ${statusDot}`} strokeWidth={0} />
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">{statusLabel}</span>
        </div>
        <span className="font-mono text-[10px] text-zinc-600">{events.length} events</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {events.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
            <Activity className="h-5 w-5 text-zinc-600" />
            <p className="text-xs text-zinc-500">
              {status === 'unconfigured'
                ? 'NEXT_PUBLIC_SUMMON_STREAM_* env vars are not set.'
                : status === 'connected'
                  ? 'Listening… events will appear here as they happen.'
                  : 'Waiting for connection.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.04]">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-3 px-4 py-1.5">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-zinc-300">
                    <span className="text-emerald-300">{ev.type}</span>
                    {ev.name ? <span className="text-zinc-500"> · {ev.name}</span> : null}
                    {ev.path ? <span className="text-zinc-500"> · {ev.path}</span> : null}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-600">{ev.appId}</p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-zinc-600">
                  {new Date(ev.receivedAt).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
