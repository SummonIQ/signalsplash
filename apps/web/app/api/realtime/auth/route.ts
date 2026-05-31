import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const contentType = req.headers.get('content-type') ?? '';
  let socketId: string | null = null;
  let channelName: string | null = null;

  if (contentType.includes('application/json')) {
    const body = await req.json();
    socketId = body.socket_id ?? body.socketId ?? null;
    channelName = body.channel_name ?? body.channelName ?? null;
  } else {
    const text = await req.text();
    const params = new URLSearchParams(text);
    socketId = params.get('socket_id') ?? params.get('socketId');
    channelName = params.get('channel_name') ?? params.get('channelName');
  }

  if (!socketId || !channelName) {
    return NextResponse.json({ error: 'Missing socket_id or channel_name' }, { status: 400 });
  }

  const secret = process.env.SUMMON_STREAM_SECRET;
  const appKey = process.env.SUMMON_STREAM_APP_KEY;
  if (!secret || !appKey) {
    return NextResponse.json({ error: 'Realtime not configured' }, { status: 500 });
  }

  const str = `${socketId}:${channelName}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(str));
  const auth = `${appKey}:${Buffer.from(sig).toString('hex')}`;
  return NextResponse.json({ auth });
}
