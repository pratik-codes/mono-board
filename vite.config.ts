import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createApiMiddleware } from './server/middleware';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'mono-board-api',
      configureServer(server) {
        server.middlewares.use(createApiMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use(createApiMiddleware());
      },
    },
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
