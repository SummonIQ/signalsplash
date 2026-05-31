/**
 * SignalSplash Analytics
 * A comprehensive analytics library for Next.js applications
 *
 * @example
 * ```tsx
 * // In your root layout
 * import { AnalyticsProvider } from '@summoniq/signalsplash-client-sdk';
 *
 * export default function RootLayout({ children }) {
 *   return (
 *     <html>
 *       <body>
 *         <AnalyticsProvider
 *           config={{
 *             appId: 'your-app-id',
 *             provider: { provider: 'applab' }, // default
 *           }}
 *         >
 *           {children}
 *         </AnalyticsProvider>
 *       </body>
 *     </html>
 *   );
 * }
 * ```
 */

// Types
export * from "./types";

// Client
export {
  AnalyticsClient,
  getAnalytics,
  identify,
  initAnalytics,
  pageView,
  reset,
  track,
} from "./client";

// React Integration
export {
  AnalyticsProvider,
  TrackClick,
  TrackVisibility,
  WebVitals,
  useAnalytics,
  useTrackEvent,
  useTrackOnMount,
  useTrackOnUnmount,
  useWebVitals,
} from "./react";

export type {
  AnalyticsProviderProps,
  TrackClickProps,
  TrackVisibilityProps,
} from "./react";
