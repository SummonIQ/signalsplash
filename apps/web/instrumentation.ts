export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
      const storage: Record<string, string> = {};
      (globalThis as unknown as Record<string, unknown>).localStorage = {
        getItem: (key: string) => storage[key] ?? null,
        setItem: (key: string, value: string) => { storage[key] = value; },
        removeItem: (key: string) => { delete storage[key]; },
        clear: () => { Object.keys(storage).forEach(k => delete storage[k]); },
        get length() { return Object.keys(storage).length; },
        key: (index: number) => Object.keys(storage)[index] ?? null,
      };
    }
  }
}
