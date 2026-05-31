'use client';

import { useEffect } from 'react';
import {
  applyThemePreference,
  THEME_PREFERENCE_STORAGE_KEY,
  type ThemePreference,
} from '@/lib/theme-preference';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'dark' || value === 'light';
}

export function ThemePreferenceSync() {
  useEffect(() => {
    const stored = window.localStorage.getItem(THEME_PREFERENCE_STORAGE_KEY);
    applyThemePreference(isThemePreference(stored) ? stored : 'dark');

    function handleStorage(event: StorageEvent) {
      if (event.key !== THEME_PREFERENCE_STORAGE_KEY) return;
      applyThemePreference(isThemePreference(event.newValue) ? event.newValue : 'dark');
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return null;
}
