// 針の見比べ（needle.html）。本番の Mark の一覧をそのまま 並べ、針の形だけを変える
import './style.css';
import './proto.css';
import './needle.css';
import barHtml from './bar.html?raw';
import { initMarks } from './marks.js';

// どちらも重心を中心に、その場で回る
const CASES = [
  ['C. A と B の中間', 'M7.33 0-3.67 4.85v-9.7z'],
  ['A. 正三角形', 'M6 0-3 5.2V-5.2z'],
  ['B. 先が少し長い二等辺三角形', 'M8.67 0-4.33 4.5v-9z'],
];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, main = document.querySelector('#cases');
const fly = new DOMParser().parseFromString(barHtml, 'text/html').querySelector('#flyout');
fly.removeAttribute('id'); fly.querySelector('.flyout-more').remove();
CASES.forEach(([name, d], i) => {
  const s = document.createElement('section'), f = fly.cloneNode(true);
  s.innerHTML = `<h2>${name}</h2><svg class="nd-big" viewBox="-14 -14 28 28" aria-hidden="true"><path d="${d}"/></svg>`; s.append(f); main.append(s);
  f.querySelector('.mk-needle path').setAttribute('d', d); f.querySelector('.mk-sub').id = `sub${i}`; f.querySelector('.mk-toggle').setAttribute('aria-controls', `sub${i}`);
  const m = initMarks(f, { reduced }); f.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') m.close(); });
  f.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); });   // ここではどこにも移動しない
});
const tone = document.querySelector('#tone');
tone.addEventListener('click', () => { const on = document.documentElement.classList.toggle('is-dark'); document.body.classList.toggle('on-black', on); tone.textContent = on ? '白い背景で見る' : '黒い背景で見る'; });
