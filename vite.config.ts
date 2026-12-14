/**
 * Vite build and dev-server configuration (F0.1).
 *
 * Proxies `/api/v1/*` requests to the OpenScientist backend so the browser can
 * talk to a same-origin API without CORS setup, while preserving unbuffered
 * Server-Sent Events (SSE) streams.
 *
 * Environment variables:
 * - `OPENSCIENTIST_BACKEND`: upstream backend origin (default `http://localhost:8080`).
 */
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const apiTarget = env.OPENSCIENTIST_BACKEND || 'http://localhost:8080';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        // Maps `@/*` imports to `<projectRoot>/src/*` (matching `tsconfig.app.json`).
        '@': '/src',
      },
    },
    server: {
      port: 5173,
      watch: {
        // Polling keeps HMR reliable inside containers / mounted filesystems.
        usePolling: true,
      },
      proxy: {
        '/api/v1': {
          target: apiTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyRes', (proxyRes) => {
              // Prevent intermediate proxies from buffering live SSE event frames.
              if (proxyRes.headers['content-type']?.includes('text/event-stream')) {
                proxyRes.headers['cache-control'] = 'no-cache';
                proxyRes.headers['x-accel-buffering'] = 'no';
              }
            });
          },
        },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api/v1': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
