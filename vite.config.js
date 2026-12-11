import { defineConfig } from 'vite';

// Served at https://yuto-akg.github.io/planetes/
export default defineConfig({
  base: '/planetes/',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
});
