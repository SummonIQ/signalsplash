'use client';

import { useEffect, useRef } from 'react';

interface Dot {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  radius: number;
  hue: number;
  // currentHue blends `hue` with a cursor-driven rainbow hue when the
  // pointer is within cursorRainbowRadius. Reset to `hue` per frame
  // and overwritten in the dot-update loop.
  currentHue: number;
  phase: number;
  connections: number[];
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  strength: number;
}

/**
 * Mouse-interactive dot grid with auto-pulsing ripples and connecting
 * lines. Ported verbatim from
 * Projects/applab/apps/desktop/components/hero-backgrounds/dot-wave-hero.tsx.
 * Drops in as a single absolute-positioned canvas — caller is
 * responsible for the section's `position: relative; overflow: hidden`.
 */
export function DotWaveHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let time = 0;
    let dots: Dot[] = [];
    const ripples: Ripple[] = [];
    const mouse = { x: -1000, y: -1000 };

    // Tight constellation — 40px spacing reads as a dense star
    // field. Connection-line max distance scales off this so
    // neighbor lines still draw between immediate neighbors.
    const spacing = 40;
    // Radius around the cursor where dots take on a rainbow hue
    // (angle around the cursor → 0–360°). Outside this radius dots
    // keep their base cyan→blue hue.
    const cursorRainbowRadius = 200;

    const initializeDots = () => {
      dots = [];
      const cols = Math.ceil(canvas.width / spacing) + 2;
      const rows = Math.ceil(canvas.height / spacing) + 2;

      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const hue = 180 + ((i + j) * 2) % 60; // Cyan to blue range
          dots.push({
            baseX: i * spacing,
            baseY: j * spacing - spacing * 2 + 8,
            x: i * spacing,
            y: j * spacing,
            radius: 1.1,
            hue,
            currentHue: hue,
            phase: i * 0.09 + j * 0.06,
            connections: [],
          });
        }
      }

      const getIndex = (col: number, row: number) => col * rows + row;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const idx = getIndex(i, j);
          const neighbors: number[] = [];
          if (i < cols - 1) neighbors.push(getIndex(i + 1, j));
          if (j < rows - 1) neighbors.push(getIndex(i, j + 1));
          if (i < cols - 1 && j < rows - 1)
            neighbors.push(getIndex(i + 1, j + 1));
          dots[idx].connections = neighbors;
        }
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      canvas.width = parent?.clientWidth || window.innerWidth;
      canvas.height = parent?.clientHeight || window.innerHeight;
      initializeDots();
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };

    // Bind click on the parent element instead of the canvas — the
    // canvas is pointer-events-none so it never receives events
    // itself, but we still want clicks on the surrounding hero to
    // spawn ripples (without blocking clicks on CTAs / links above).
    const handleClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        radius: 0,
        maxRadius: 300,
        strength: 30,
      });
    };

    const parent = canvas.parentElement;
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove);
    parent?.addEventListener('click', handleClick);

    const animate = () => {
      // Nudged from 0.006 → 0.012 — fabric drift now reads as a
      // gentle but visible breath. Auto-ripples are still off; the
      // only ripples come from explicit user clicks.
      time += 0.012;

      // Match the marketing layout's page bg (#09090b) so the canvas
      // disappears seamlessly into the surrounding sections at the
      // top/bottom edges where the mask gradient fades dots out.
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.radius += 4;
        if (ripple.radius > ripple.maxRadius) {
          ripples.splice(i, 1);
        }
      }

      dots.forEach(dot => {
        // Cursor proximity drives two effects: rainbow hue (primary
        // signal) and a dampening of the ambient wave drift (secondary —
        // dots near the cursor look "settled" so the color shift reads
        // cleanly, not lost under fabric motion).
        const distToMouse = Math.hypot(
          dot.baseX - mouse.x,
          dot.baseY - mouse.y,
        );
        let cursorIntensity = 0;
        if (distToMouse < cursorRainbowRadius) {
          cursorIntensity = 1 - distToMouse / cursorRainbowRadius;
          const angle = Math.atan2(
            dot.baseY - mouse.y,
            dot.baseX - mouse.x,
          );
          const rainbowHue = ((angle * 180) / Math.PI + 360) % 360;
          dot.currentHue =
            dot.hue * (1 - cursorIntensity) + rainbowHue * cursorIntensity;
        } else {
          dot.currentHue = dot.hue;
        }

        // Damp the ambient wave amplitude to as little as 30% when
        // the cursor is right on the dot, scaling back up to 100% as
        // we exit the rainbow radius. Color stays the dominant signal.
        const waveDamp = 1 - cursorIntensity * 0.7;
        const waveX = Math.sin(dot.phase + time) * 8 * waveDamp;
        const waveY = Math.cos(dot.phase * 0.7 + time * 0.8) * 8 * waveDamp;

        let rippleInfluenceX = 0;
        let rippleInfluenceY = 0;
        ripples.forEach(ripple => {
          const dist = Math.hypot(
            dot.baseX - ripple.x,
            dot.baseY - ripple.y,
          );
          const ringDist = Math.abs(dist - ripple.radius);
          if (ringDist < 50) {
            const strength =
              (1 - ringDist / 50) *
              ripple.strength *
              (1 - ripple.radius / ripple.maxRadius);
            const angle = Math.atan2(
              dot.baseY - ripple.y,
              dot.baseX - ripple.x,
            );
            rippleInfluenceX += Math.cos(angle) * strength;
            rippleInfluenceY += Math.sin(angle) * strength;
          }
        });

        dot.x = dot.baseX + waveX + rippleInfluenceX;
        dot.y = dot.baseY + waveY + rippleInfluenceY;

        const activity = Math.abs(rippleInfluenceX) + Math.abs(rippleInfluenceY);
        dot.radius = 1.1 + Math.min(activity * 0.08, 2);
      });

      ctx.lineWidth = 1;
      dots.forEach(dot => {
        dot.connections.forEach(neighborIdx => {
          const neighbor = dots[neighborIdx];
          if (!neighbor) return;

          const dist = Math.hypot(dot.x - neighbor.x, dot.y - neighbor.y);
          const maxDist = spacing * 1.8;

          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.15;
            const avgHue = (dot.currentHue + neighbor.currentHue) / 2;

            ctx.beginPath();
            ctx.moveTo(dot.x, dot.y);
            ctx.lineTo(neighbor.x, neighbor.y);
            ctx.strokeStyle = `hsla(${avgHue}, 70%, 50%, ${alpha})`;
            ctx.stroke();
          }
        });
      });

      dots.forEach(dot => {
        const glowSize = dot.radius * 4;
        const glow = ctx.createRadialGradient(
          dot.x,
          dot.y,
          0,
          dot.x,
          dot.y,
          glowSize,
        );
        glow.addColorStop(0, `hsla(${dot.currentHue}, 80%, 60%, 0.1)`);
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.fillRect(
          dot.x - glowSize,
          dot.y - glowSize,
          glowSize * 2,
          glowSize * 2,
        );

        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${dot.currentHue}, 80%, 70%, 0.34)`;
        ctx.fill();
      });

      ripples.forEach(ripple => {
        const alpha = 0.3 * (1 - ripple.radius / ripple.maxRadius);
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `hsla(200, 70%, 60%, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      const corners = [
        { x: 0, y: 0, hue: 200 },
        { x: canvas.width, y: canvas.height, hue: 180 },
      ];

      corners.forEach(corner => {
        const gradient = ctx.createRadialGradient(
          corner.x,
          corner.y,
          0,
          corner.x,
          corner.y,
          Math.min(canvas.width, canvas.height) * 0.4,
        );
        gradient.addColorStop(0, `hsla(${corner.hue}, 60%, 50%, 0.1)`);
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      });

      // ── Edge fades — painted over the dot grid using the page bg
      //    color (#09090b) so the canvas dissolves into the
      //    surrounding sections rather than ending on a hard edge.
      //
      // Top: tight ~24px fade so dots stay close to the top of the
      // hero. The marketing nav (fixed h-14) sits above this and is
      // semi-transparent; bringing dots nearly to y=0 keeps the area
      // under the nav from feeling like an empty band.
      const topFadeHeight = 24;
      const topFade = ctx.createLinearGradient(0, 0, 0, topFadeHeight);
      topFade.addColorStop(0, '#09090b');
      topFade.addColorStop(1, 'rgba(9,9,11,0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, canvas.width, topFadeHeight);

      // Bottom: blobby fade. Starts well before the bottom edge
      // (~42% down the canvas) because the dashboard mockup in the
      // hero foreground begins around that y-coordinate — dots
      // floating behind the mockup look messy. Each blob is a soft
      // radial gradient of #09090b painted over the dot grid; varied
      // x/y offsets and radii make the upper boundary irregular.
      const W = canvas.width;
      const H = canvas.height;
      const fadeStart = H * 0.48;
      const blobs = [
        { x: W * 0.12, y: fadeStart + 80, r: W * 0.42 },
        { x: W * 0.38, y: fadeStart + 30, r: W * 0.5 },
        { x: W * 0.64, y: fadeStart + 110, r: W * 0.48 },
        { x: W * 0.88, y: fadeStart + 50, r: W * 0.44 },
        // Extra wide blob centered low to seal the very bottom.
        { x: W * 0.5, y: H + W * 0.05, r: W * 0.72 },
      ];
      for (const blob of blobs) {
        const g = ctx.createRadialGradient(
          blob.x,
          blob.y,
          0,
          blob.x,
          blob.y,
          blob.r,
        );
        g.addColorStop(0, '#09090b');
        g.addColorStop(0.5, 'rgba(9,9,11,0.78)');
        g.addColorStop(1, 'rgba(9,9,11,0)');
        ctx.fillStyle = g;
        const top = Math.max(0, blob.y - blob.r);
        const height = Math.min(H, blob.y + blob.r) - top;
        ctx.fillRect(0, top, W, height);
      }
      // Solid baseline fade under everything so no dot bleeds through
      // any gap between blob centers near the very bottom edge.
      const baselineH = Math.min(H * 0.18, 160);
      const baseline = ctx.createLinearGradient(0, H - baselineH, 0, H);
      baseline.addColorStop(0, 'rgba(9,9,11,0)');
      baseline.addColorStop(1, '#09090b');
      ctx.fillStyle = baseline;
      ctx.fillRect(0, H - baselineH, W, baselineH);

      animationId = requestAnimationFrame(animate);
    };

    animate();
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      parent?.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      // Edge fades are painted in-canvas at the end of each frame
      // (see the topFade / blobby bottom gradients in animate()), so
      // no CSS mask is needed here. Keeping the canvas pointer-events
      // off so clicks bubble to the section's handleClick listener.
      //
      // Keep the dot grid aligned to the hero instead of extending it
      // under the fixed marketing nav at scroll top.
      className="pointer-events-none absolute inset-x-0 h-full w-full"
      style={{ top: 0 }}
      aria-hidden="true"
    />
  );
}
