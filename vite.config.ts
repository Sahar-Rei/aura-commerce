import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_FUNCTIONS_EMULATOR_ORIGIN ?? 'http://127.0.0.1:5001',
        changeOrigin: true,
        rewrite: (reqPath) => {
          const projectId = process.env.VITE_FIREBASE_PROJECT_ID ?? 'aura-commerce-demo';
          return `/${projectId}/us-central1/api${reqPath}`;
        },
      },
    },
  },
});
