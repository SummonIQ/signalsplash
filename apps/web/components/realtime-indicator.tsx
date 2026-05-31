'use client';
import { useEffect, useRef, useState } from 'react';

export function RealtimeIndicator({ appId }: { appId?: string }) {
  const [liveCount, setLiveCount] = useState(0);
  const lastEvents = useRef<number[]>([]);

  useEffect(() => {
    const channel = appId ? `private-analytics-${appId}` : 'private-analytics-all';
    const wsHost = process.env.NEXT_PUBLIC_SUMMON_STREAM_WS_HOST;
    const appKey = process.env.NEXT_PUBLIC_SUMMON_STREAM_APP_KEY;
    if (!wsHost || !appKey) return;

    let ws: WebSocket;
    let socketId: string;

    async function connect() {
      ws = new WebSocket(`wss://${wsHost}/app/${appKey}`);

      ws.onmessage = async (e) => {
        const msg = JSON.parse(e.data);
        if (msg.event === 'pusher:connection_established') {
          socketId = JSON.parse(msg.data).socket_id;
          const res = await fetch('/api/realtime/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ socket_id: socketId, channel_name: channel }),
          });
          const { auth } = await res.json();
          ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel, auth } }));
        } else if (msg.event === 'analytics.events') {
          const now = Date.now();
          lastEvents.current.push(now);
          lastEvents.current = lastEvents.current.filter(t => now - t < 5 * 60 * 1000);
          setLiveCount(lastEvents.current.length);
        }
      };
    }

    connect();

    const interval = setInterval(() => {
      const now = Date.now();
      lastEvents.current = lastEvents.current.filter(t => now - t < 5 * 60 * 1000);
      setLiveCount(lastEvents.current.length);
    }, 30_000);

    return () => { ws?.close(); clearInterval(interval); };
  }, [appId]);

  if (liveCount === 0) return null;

  return (
    <div className="flex items-center gap-1.5 text-xs text-emerald-400">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      {liveCount} live
    </div>
  );
}
