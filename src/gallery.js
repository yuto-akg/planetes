// ギャラリー：実物の写真と動画。押すと大きく見られる
import './style.css';
import './proto.css';
import './gallery.css';
import { initBar } from './bar.js';
import { smoothScroll } from './flow.js';
import { playInView } from './clips.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
smoothScroll({ reduced }); initBar({ reduced }); playInView({ reduced });

// 絞り込み：Mark が増えたら、gallery.html にボタンと data-tags を足すだけ
const items = [...document.querySelectorAll('.g-open')], tabs = [...document.querySelectorAll('[data-f]')];
tabs.forEach((t) => t.addEventListener('click', () => {
  tabs.forEach((o) => o.setAttribute('aria-pressed', o === t));
  items.forEach((i) => { i.hidden = !!t.dataset.f && !i.dataset.tags.split(' ').includes(t.dataset.f); });
}));

// 大きく見る：左右のボタン、矢印キーで前後へ
const big = document.querySelector('.g-big'), box = big.querySelector('div'), cap = big.querySelector('p');
let now = 0;
const show = (step, from) => {
  const list = items.filter((i) => !i.hidden); now = from ? list.indexOf(from) : (now + step + list.length) % list.length;
  const b = list[now], m = b.firstElementChild.cloneNode(); m.removeAttribute('loading');
  if (m.tagName === 'VIDEO') { m.controls = true; m.muted = true; m.autoplay = !reduced; m.preload = 'auto'; }
  box.replaceChildren(m); cap.textContent = document.documentElement.lang === 'en' ? b.dataset.capEn : b.dataset.ja;
};
items.forEach((b) => b.addEventListener('click', () => { show(0, b); big.showModal(); }));
big.addEventListener('click', (e) => { if (e.target.closest('.g-prev')) show(-1); else if (e.target.closest('.g-next')) show(1); else if (!e.target.closest('img, video')) big.close(); });
big.addEventListener('keydown', (e) => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowLeft') show(-1); if (e.key === 'ArrowRight') show(1); });
big.addEventListener('close', () => box.replaceChildren());
