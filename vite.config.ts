/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.RBS_BACKEND_URL || 'http://localhost:5080';
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'print.css'],
        manifest: {
          name: 'Restaurant Billing System',
          short_name: 'RBS',
          theme_color: '#1E3A5F',
          background_color: '#F8FAFC',
          display: 'standalone',
          start_url: '/',
          icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
        },
        workbox: {
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/hubs\//],
          runtimeCaching: [
            {
              // Menu and floor plan stay available for an offline start (NFR-AVL-03).
              urlPattern: ({ url }) => /\/api\/v1\/(menu\/categories|tables|settings\/outlet)$/.test(url.pathname),
              handler: 'NetworkFirst',
              options: { cacheName: 'rbs-api-offline', networkTimeoutSeconds: 4 },
            },
          ],
        },
      }),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: backend, changeOrigin: false },
        '/hubs': { target: backend, ws: true, changeOrigin: false },
        // background jobs dashboard (Hangfire), opened from the error log by users with error.manage
        '/hangfire': { target: backend, changeOrigin: false },
      },
    },
    build: {
      sourcemap: true,
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          // Long-lived vendor chunks so a deploy only re-downloads app code.
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
              {
                name: 'data',
                test: /node_modules[\\/](@tanstack|axios|zustand|@microsoft[\\/]signalr|idb-keyval)[\\/]/,
              },
              { name: 'ui', test: /node_modules[\\/](radix-ui|@radix-ui|lucide-react|sonner|@floating-ui)[\\/]/ },
              { name: 'forms', test: /node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/ },
              {
                name: 'i18n-dates',
                test: /node_modules[\\/](i18next|react-i18next|date-fns|nepali-date-converter|decimal\.js)[\\/]/,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/api/schema.d.ts', 'src/app/main.tsx'],
        // Frontend design: 100% on billCalc, 70% on the unit-tested modules (money, dates, permissions, stores, helpers).
        thresholds: {
          'src/shared/lib/billCalc.ts': { lines: 100, branches: 100, functions: 100, statements: 100 },
          'src/{shared/lib,stores,api/problem.ts}/**': { lines: 70, branches: 70, functions: 70, statements: 70 },
        },
      },
    },
  };
});
