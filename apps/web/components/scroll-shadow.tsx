'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

function joinClasses(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

type ScrollShadowAxis = 'horizontal' | 'vertical' | 'both';
type ScrollShadowSize = 'sm' | 'md' | 'lg';

const sizeClasses: Record<ScrollShadowSize, { horizontal: string; vertical: string }> = {
  sm: { horizontal: 'w-6', vertical: 'h-6' },
  md: { horizontal: 'w-16', vertical: 'h-16' },
  lg: { horizontal: 'w-24', vertical: 'h-24' },
};

const defaultFadeDistance: Record<ScrollShadowSize, number> = {
  sm: 32,
  md: 80,
  lg: 128,
};

export function ScrollShadow({
  children,
  axes = 'both',
  size = 'md',
  intensity = 0.45,
  fadeDistance,
  className,
  scrollClassName,
  shadowClassName,
}: {
  children: ReactNode;
  axes?: ScrollShadowAxis;
  size?: ScrollShadowSize;
  intensity?: number;
  fadeDistance?: number;
  className?: string;
  scrollClassName?: string;
  shadowClassName?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [opacity, setOpacity] = useState({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });

  const updateShadows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const distance = fadeDistance ?? defaultFadeDistance[size];
    const maxScrollLeft = Math.max(el.scrollWidth - el.clientWidth, 0);
    const maxScrollTop = Math.max(el.scrollHeight - el.clientHeight, 0);
    const hasHorizontal = axes === 'horizontal' || axes === 'both';
    const hasVertical = axes === 'vertical' || axes === 'both';

    setOpacity({
      left: hasHorizontal && maxScrollLeft > 1
        ? clamp(el.scrollLeft / distance) * intensity
        : 0,
      right: hasHorizontal && maxScrollLeft > 1
        ? clamp((maxScrollLeft - el.scrollLeft) / distance) * intensity
        : 0,
      top: hasVertical && maxScrollTop > 1
        ? clamp(el.scrollTop / distance) * intensity
        : 0,
      bottom: hasVertical && maxScrollTop > 1
        ? clamp((maxScrollTop - el.scrollTop) / distance) * intensity
        : 0,
    });
  }, [axes, fadeDistance, intensity, size]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const frame = window.requestAnimationFrame(updateShadows);
    const observer = new ResizeObserver(updateShadows);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [updateShadows]);

  const shadowBase = joinClasses(
    'pointer-events-none absolute z-30 from-black to-transparent transition-opacity duration-100',
    shadowClassName,
  );

  return (
    <div className={joinClasses('relative overflow-hidden', className)}>
      <div
        ref={scrollRef}
        onScroll={updateShadows}
        className={joinClasses('overflow-auto', scrollClassName)}
      >
        {children}
      </div>
      <div
        aria-hidden
        className={joinClasses(shadowBase, 'inset-y-0 left-0 bg-gradient-to-r', sizeClasses[size].horizontal)}
        style={{ opacity: opacity.left }}
      />
      <div
        aria-hidden
        className={joinClasses(shadowBase, 'inset-y-0 right-0 bg-gradient-to-l', sizeClasses[size].horizontal)}
        style={{ opacity: opacity.right }}
      />
      <div
        aria-hidden
        className={joinClasses(shadowBase, 'inset-x-0 top-0 bg-gradient-to-b', sizeClasses[size].vertical)}
        style={{ opacity: opacity.top }}
      />
      <div
        aria-hidden
        className={joinClasses(shadowBase, 'inset-x-0 bottom-0 bg-gradient-to-t', sizeClasses[size].vertical)}
        style={{ opacity: opacity.bottom }}
      />
    </div>
  );
}
