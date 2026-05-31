import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'SignalSplash — Analytics for Modern Teams';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function TwitterImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#09090b',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Subtle radial glow behind logo */}
        <div
          style={{
            position: 'absolute',
            width: 600,
            height: 600,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(34,211,238,0.12) 0%, rgba(251,191,36,0.06) 40%, transparent 70%)',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -55%)',
          }}
        />

        {/* Logo + wordmark */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          {/* Lightning bolt */}
          <svg
            width="64"
            height="72"
            viewBox="0 0 24 24"
            fill="none"
            style={{ filter: 'drop-shadow(0 0 18px rgba(251,191,36,0.6))' }}
          >
            <polygon
              points="13 2 3 14 12 14 11 22 21 10 12 10"
              fill="rgb(251,191,36)"
            />
          </svg>
          {/* Wordmark */}
          <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, letterSpacing: -1 }}>
            <span
              style={{
                background: 'linear-gradient(90deg, rgb(222,163,58) 0%, rgb(195,185,145) 100%)',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              Signal
            </span>
            <span
              style={{
                background: 'linear-gradient(90deg, rgb(56,210,230) 0%, rgb(120,170,178) 100%)',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              Splash
            </span>
          </div>
        </div>

        {/* Tagline */}
        <div
          style={{
            fontSize: 28,
            color: 'rgba(255,255,255,0.6)',
            marginTop: 24,
            letterSpacing: -0.5,
          }}
        >
          Analytics for Modern Teams
        </div>

        {/* Bottom accent line */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: '100%',
            height: 4,
            background:
              'linear-gradient(90deg, transparent 0%, rgb(251,191,36) 30%, rgb(34,211,238) 70%, transparent 100%)',
          }}
        />
      </div>
    ),
    { ...size },
  );
}
