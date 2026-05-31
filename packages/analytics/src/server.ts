/**
 * Server-side analytics exports
 * Use this for API routes and server-side analytics processing
 */

export { AnalyticsStorage, type AnalyticsEvent, type Session } from './storage';

// Create a default storage instance for the orchestrator
import path from 'path';
import { AnalyticsStorage } from './storage';

// Default storage path for orchestrator
const ORCHESTRATOR_DATA_PATH = path.join(process.cwd(), 'apps/orchestrator/.analytics-data.json');

export const storage = new AnalyticsStorage(ORCHESTRATOR_DATA_PATH);

// Helper to create storage with custom path
export function createStorage(dataFilePath: string): AnalyticsStorage {
  return new AnalyticsStorage(dataFilePath);
}
