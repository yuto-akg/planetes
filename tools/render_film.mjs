// tools/film.html を Chrome で開き、1 コマずつ PNG に書き出す。
// 使い方: (vite 開発サーバーを起動したまま) node tools/render_film.mjs <URL> <出力フォルダ>
// playwright は審査済みの cutaway スキルのものを借り、ブラウザはこの PC の Chrome を使う（ダウンロードしない）。
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';

const require = createRequire(join(os.homedir(), '.claude/skills/cutaway/package.json'));
const { chromium } = require('playwright');

const [url, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
await page.goto(url);
await page.waitForFunction(() => window.filmReady === true, null, { timeout: 120000 });
const n = await page.evaluate(() => window.film.frames);
const t0 = Date.now();
for (let i = 0; i < n; i++) {
  const data = await page.evaluate((k) => window.film.frame(k), i);
  writeFileSync(join(out, `f${String(i).padStart(4, '0')}.png`), Buffer.from(data.split(',')[1], 'base64'));
  if (i % 60 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
await browser.close();
console.log('done', n);
