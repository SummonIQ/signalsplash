import { Zap } from 'lucide-react';
import { Lexend } from 'next/font/google';

const lexend = Lexend({ subsets: ['latin'], weight: ['600', '700'] });

export function LogoMark({ size = 1 }: { size?: number }) {
  const s = size;
  return (
    <div className="flex items-center gap-2" style={{ transform: `scale(${s})`, transformOrigin: 'left center' }}>
      <div className="relative flex items-center justify-center" style={{ width: 40, height: 40, transform: 'translateX(6px)' }}>
        <svg viewBox="-26 -27 76 78" aria-hidden="true" style={{ position: 'absolute', height: '46px', width: '42px', transform: 'scaleX(0.85) rotate(20deg)' }}>
          <defs>
            <radialGradient id="lm-boltGrad1" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="rgba(251,191,36,0.45)" />
              <stop offset="30%"  stopColor="rgba(251,191,36,0.52)" />
              <stop offset="60%"  stopColor="rgba(251,191,36,0.60)" />
              <stop offset="100%" stopColor="rgba(251,191,36,0.65)" />
            </radialGradient>
            <radialGradient id="lm-boltGrad1b" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="rgba(251,165,40,0.40)" />
              <stop offset="30%"  stopColor="rgba(251,165,40,0.46)" />
              <stop offset="60%"  stopColor="rgba(251,165,40,0.54)" />
              <stop offset="100%" stopColor="rgba(251,165,40,0.62)" />
            </radialGradient>
            <radialGradient id="lm-boltGrad2" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="rgba(251,146,60,0.12)" />
              <stop offset="30%"  stopColor="rgba(251,146,60,0.22)" />
              <stop offset="60%"  stopColor="rgba(251,146,60,0.36)" />
              <stop offset="100%" stopColor="rgba(251,146,60,0.55)" />
            </radialGradient>
            <radialGradient id="lm-boltGrad3" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="rgba(103,232,249,0.10)" />
              <stop offset="30%"  stopColor="rgba(103,232,249,0.20)" />
              <stop offset="60%"  stopColor="rgba(103,232,249,0.33)" />
              <stop offset="100%" stopColor="rgba(103,232,249,0.50)" />
            </radialGradient>
            <radialGradient id="lm-boltGrad2b" cx="50%" cy="50%" r="50%">
              <stop offset="0%"   stopColor="rgba(180,200,180,0.10)" />
              <stop offset="30%"  stopColor="rgba(200,210,130,0.20)" />
              <stop offset="60%"  stopColor="rgba(220,185,80,0.33)" />
              <stop offset="100%" stopColor="rgba(240,170,50,0.50)" />
            </radialGradient>
          </defs>
          <g style={{ filter: 'drop-shadow(0 0 4px rgba(103,232,249,0.45))' }}>
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10" fill="url(#lm-boltGrad3)" opacity="0.80" transform="translate(-0.5,-0.5) rotate(-18.5,12,12) translate(12,12) scale(3.1,2.92) translate(-12,-12)" />
          </g>
          <g style={{ filter: 'drop-shadow(0 0 4px rgba(180,210,150,0.4))' }}>
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10" fill="url(#lm-boltGrad2b)" opacity="0.90" transform="translate(-0.5,-0.5) rotate(-13.5,12,12) translate(12,12) scale(2.55,2.4) translate(-12,-12)" />
          </g>
          <g style={{ filter: 'drop-shadow(0 0 4px rgba(251,146,60,0.4))' }}>
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10" fill="url(#lm-boltGrad2)" opacity="0.95" transform="translate(-0.5,-0.5) rotate(-10.5,12,12) translate(12,12) scale(2.0,1.88) translate(-12,-12)" />
          </g>
          <g style={{ filter: 'drop-shadow(0 0 4px rgba(251,191,36,0.5))' }}>
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10" fill="url(#lm-boltGrad1b)" opacity="1.0" transform="translate(-0.5,-0.5) rotate(-8.5,12,12) translate(12,12) scale(1.5,1.42) translate(-12,-12)" />
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10" fill="url(#lm-boltGrad1)" opacity="1.0"  transform="translate(-0.5,-0.5) rotate(-7.5,12,12) translate(12,12) scale(1.0,0.95) translate(-12,-12)" />
          </g>
        </svg>
        <Zap
          strokeWidth={1}
          strokeLinecap="square"
          strokeLinejoin="miter"
          strokeMiterlimit={10}
          fill="rgb(251,191,36)"
          style={{
            position: 'relative',
            width: 30,
            height: 34,
            opacity: 0,
            color: 'rgba(5,5,15,0.78)',
            transform: 'scaleX(0.78) rotate(10deg)',
            filter: 'drop-shadow(0 0 4px rgba(253,230,138,0.9)) drop-shadow(0 0 10px rgba(253,230,138,0.7)) drop-shadow(0 0 22px rgba(251,191,36,0.4)) drop-shadow(0 0 8px rgba(120,53,6,0.6)) drop-shadow(0 0 18px rgba(0,0,0,0.5))',
          }}
        />
      </div>
      <span className={`${lexend.className} text-[1.2rem] tracking-tight`}>
        <span style={{
          display: 'inline-block',
          background: 'linear-gradient(90deg, rgb(222,163,58) 0%, rgb(195,185,145) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>Signal</span><span style={{
          display: 'inline-block',
          background: 'linear-gradient(90deg, rgb(56,210,230) 0%, rgb(120,170,178) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>Splash</span>
      </span>
    </div>
  );
}
