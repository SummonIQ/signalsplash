import { defineConfig } from 'tsup';

export default defineConfig([
  // Client-side builds (with "use client" banner)
  {
    entry: {
      index: 'src/index.tsx',
      client: 'src/client.ts',
      react: 'src/react.tsx',
      types: 'src/types.ts',
    },
    format: ['cjs', 'esm'],
    dts: true,
    sourcemap: true,
    clean: false,
    minify: false,
    injectStyle: true,
    external: ['react', 'next', 'next/*', 'next/navigation', 'web-vitals'],
    banner: {
      js: '"use client";',
    },
  },
  // Server-side builds (no "use client" banner)
  {
    entry: {
      server: 'src/server.ts',
      storage: 'src/storage.ts',
    },
    format: ['cjs', 'esm'],
    dts: true,
    sourcemap: true,
    clean: false, // Don't clean since first config already did
    minify: false,
    external: ['react', 'next', 'next/*', 'next/navigation'],
  },
]);
