/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api/classify': {
          target: env.VITE_N8N_ORIGIN || 'https://example-n8n.local',
          changeOrigin: true,
          rewrite: () => env.VITE_N8N_WEBHOOK_PATH || '/webhook/practice-8-classify',
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.ts',
      testTimeout: 20000,
    },
  };
});
