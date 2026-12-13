// ギャラリー：実物の写真と動画。押すと大きく見られる
import './style.css';
import './proto.css';
import './gallery.css';
import { initBar } from './bar.js';
import { smoothScroll } from './flow.js';
import { playInView } from './clips.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
smoothScroll({ reduced }); initBar({ reduced }); playInView({ reduced });

const big = document.querySelector('.g-big'), box = big.querySelector('div'), cap = big.querySelector('p');
document.querySelectorAll('.g-open').forEach((b) => b.addEventListener('click', () => {
  const m = b.firstElementChild.cloneNode(); m.removeAttribute('loading');
  if (m.tagName === 'VIDEO') { m.controls = true; m.muted = true; m.autoplay = !reduced; m.preload = 'auto'; }
  box.replaceChildren(m); cap.innerHTML = b.nextElementSibling.innerHTML; big.showModal();
}));
big.addEventListener('click', (e) => { if (e.target === big || e.target.closest('.g-close')) big.close(); });
big.addEventListener('close', () => box.replaceChildren());
