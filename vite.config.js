import { defineConfig } from 'vite';

// base './' permite publicar la demo en cualquier subruta (GitHub Pages, CDN, etc.)
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600,
  },
});
