import { defineConfig } from 'vite';

// Served at https://yuto-akg.github.io/planetes/
export default defineConfig({
  base: '/planetes/',
  build: {
    target: 'es2022',
    rollupOptions: { input: { main: 'index.html', lab: 'lab.html', opening: 'opening.html', logo: 'logo.html' } },
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
});
