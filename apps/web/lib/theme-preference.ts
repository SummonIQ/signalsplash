export type ThemePreference = 'dark' | 'light';

export const THEME_PREFERENCE_STORAGE_KEY = 'signalsplash.themePreference.v1';

export function applyThemePreference(theme: ThemePreference) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.dataset.theme = theme;
}
