import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: {
    target: 'es2022',
    // The preload polyfill uses fetch(), which a strict CSP forbids; everything is inlined anyway
    modulePreload: { polyfill: false },
  },
  server: { port: 5178, strictPort: true },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    pool: 'forks',
    globals: true,
  },
});
