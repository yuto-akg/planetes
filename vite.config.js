import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// ヘッダーは src/bar.html の 1 つだけ。bar:mark1 は Mark 1、bar:home は PLANETES、bar:sub はほかのページ用
const bar = {
  name: 'planetes-bar',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/<!-- bar:(mark1|home|sub) -->/, (_, at) => readFileSync(new URL('./src/bar.html', import.meta.url), 'utf8').trim()
    .replaceAll('{{mark1}}', at === 'mark1' ? '' : './mark1').replaceAll('{{home}}', at === 'home' ? '' : './').replace('{{state}}', at === 'mark1' ? ' on-black is-clear' : '')) },
};

// Served at https://yuto-akg.github.io/planetes/
export default defineConfig({
  base: '/planetes/',
  plugins: [bar],
  build: {
    target: 'es2022',
    rollupOptions: { input: { planetes: 'index.html', mark1: 'mark1.html', mark0: 'mark0.html', gallery: 'gallery.html', yorimichi: 'yorimichi.html', lab: 'lab.html', opening: 'opening.html' } },
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
});
