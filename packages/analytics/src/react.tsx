"use client";

/**
 * SignalSplash Analytics React Integration
 * Provider, hooks, and components for Next.js
 */

import { usePathname, useSearchParams } from "next/navigation";
import * as React from "react";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { AnalyticsClient, getAnalytics, initAnalytics } from "./client";
import type { AnalyticsConfig, EventPropertyValue, UserTraits } from "./types";

// ============================================
// Context
// ============================================

interface AnalyticsContextValue {
  client: AnalyticsClient | null;
  track: (
    name: string,
    properties?: Record<string, EventPropertyValue>,
  ) => void;
  pageView: (properties?: Record<string, EventPropertyValue>) => void;
  identify: (userId: string, traits?: UserTraits) => void;
  reset: () => void;
}

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null);

// ============================================
// Provider
// ============================================

export interface AnalyticsProviderProps {
  children: React.ReactNode;
  config: AnalyticsConfig;
}

/**
 * Internal component that uses useSearchParams for page tracking.
 * Wrapped in Suspense to handle Next.js static generation.
 */
function PageTracker({
  config,
  clientRef,
}: {
  config: AnalyticsConfig;
  clientRef: React.RefObject<AnalyticsClient | null>;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastPathRef = useRef<string>("");

  // Track page views on route change
  useEffect(() => {
    const currentPath =
      pathname +
      (searchParams?.toString() ? `?${searchParams.toString()}` : "");

    // Only track if path actually changed (avoid double tracking)
    if (
      config.trackPageViews !== false &&
      currentPath !== lastPathRef.current
    ) {
      lastPathRef.current = currentPath;
      // Small delay to ensure document title is updated
      setTimeout(() => {
        clientRef.current?.pageView();
      }, 0);
    }
  }, [pathname, searchParams, config.trackPageViews, clientRef]);

  return null;
}

export function AnalyticsProvider({
  children,
  config,
}: AnalyticsProviderProps) {
  const clientRef = useRef<AnalyticsClient | null>(null);

  // Initialize client
  useEffect(() => {
    clientRef.current = initAnalytics(config);

    return () => {
      clientRef.current?.destroy();
      clientRef.current = null;
    };
  }, [config]);

  const track = useCallback(
    (name: string, properties?: Record<string, EventPropertyValue>) => {
      clientRef.current?.track(name, properties);
    },
    [],
  );

  const pageView = useCallback(
    (properties?: Record<string, EventPropertyValue>) => {
      clientRef.current?.pageView(properties);
    },
    [],
  );

  const identify = useCallback((userId: string, traits?: UserTraits) => {
    clientRef.current?.identify(userId, traits);
  }, []);

  const reset = useCallback(() => {
    clientRef.current?.reset();
  }, []);

  const value: AnalyticsContextValue = {
    client: clientRef.current,
    track,
    pageView,
    identify,
    reset,
  };

  return (
    <AnalyticsContext.Provider value={value}>
      <Suspense fallback={null}>
        <PageTracker config={config} clientRef={clientRef} />
      </Suspense>
      {children}
    </AnalyticsContext.Provider>
  );
}

// ============================================
// Hooks
// ============================================

/**
 * Hook to access analytics functions
 */
export function useAnalytics() {
  const context = useContext(AnalyticsContext);

  if (!context) {
    // Return no-op functions when not in provider context
    return {
      track: () => {},
      pageView: () => {},
      identify: () => {},
      reset: () => {},
      client: null,
    };
  }

  return context;
}

/**
 * Hook to track a custom event
 */
export function useTrackEvent() {
  const { track } = useAnalytics();
  return track;
}

/**
 * Hook to track an event on mount
 */
export function useTrackOnMount(
  eventName: string,
  properties?: Record<string, EventPropertyValue>,
) {
  const { track } = useAnalytics();
  const tracked = useRef(false);

  useEffect(() => {
    if (!tracked.current) {
      tracked.current = true;
      track(eventName, properties);
    }
  }, [eventName, properties, track]);
}

/**
 * Hook to track an event on unmount
 */
export function useTrackOnUnmount(
  eventName: string,
  properties?: Record<string, EventPropertyValue>,
) {
  const { track } = useAnalytics();
  const propsRef = useRef(properties);
  propsRef.current = properties;

  useEffect(() => {
    return () => {
      track(eventName, propsRef.current);
    };
  }, [eventName, track]);
}

// ============================================
// Components
// ============================================

/**
 * Component to track clicks with analytics
 */
export interface TrackClickProps {
  children: React.ReactElement<{ onClick?: React.MouseEventHandler }>;
  eventName: string;
  properties?: Record<string, EventPropertyValue>;
}

export function TrackClick({
  children,
  eventName,
  properties,
}: TrackClickProps) {
  const { track } = useAnalytics();

  const handleClick = (e: React.MouseEvent) => {
    track(eventName, properties);
    // Call original onClick if it exists
    children.props.onClick?.(e);
  };

  return React.cloneElement(children, {
    onClick: handleClick,
  });
}

/**
 * Component to track visibility with analytics
 */
export interface TrackVisibilityProps {
  children: React.ReactNode;
  eventName: string;
  properties?: Record<string, EventPropertyValue>;
  threshold?: number;
  triggerOnce?: boolean;
}

export function TrackVisibility({
  children,
  eventName,
  properties,
  threshold = 0.5,
  triggerOnce = true,
}: TrackVisibilityProps) {
  const { track } = useAnalytics();
  const ref = useRef<HTMLDivElement>(null);
  const tracked = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (triggerOnce && tracked.current) return;
            tracked.current = true;
            track(eventName, properties);
          }
        });
      },
      { threshold },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [eventName, properties, threshold, triggerOnce, track]);

  return <div ref={ref}>{children}</div>;
}

// ============================================
// Web Vitals Integration
// ============================================

/**
 * Track Web Vitals (call this in your app's root)
 */
export function useWebVitals() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Dynamic import to avoid issues with SSR
    import("web-vitals")
      .then(({ onCLS, onFID, onLCP, onFCP, onTTFB, onINP }) => {
        const handleMetric = (metric: {
          name: string;
          value: number;
          rating: string;
        }) => {
          // Call getAnalytics() lazily so we always get the initialized singleton,
          // regardless of whether AnalyticsProvider has mounted yet.
          getAnalytics()?.trackWebVital(
            metric.name as "LCP" | "FID" | "CLS" | "FCP" | "TTFB" | "INP",
            metric.value,
            metric.rating as "good" | "needs-improvement" | "poor",
          );
        };

        onCLS(handleMetric);
        onFID(handleMetric);
        onLCP(handleMetric);
        onFCP(handleMetric);
        onTTFB(handleMetric);
        onINP(handleMetric);
      })
      .catch(() => {
        // web-vitals not installed, skip
      });
  }, []);
}

/**
 * Component to track Web Vitals
 */
export function WebVitals() {
  useWebVitals();
  return null;
}
