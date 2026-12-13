import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import './proto.css';
import { initTop } from './top.js';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- smooth scroll ----------
let holdTop = null;   // top.js が用意する
if (!reduced) {
  const lenis = new Lenis({ lerp: 0.11, virtualScroll: (d) => {
    if (!holdTop || !d.event.type.includes('wheel') || d.event.ctrlKey || Math.abs(d.deltaX) >= Math.abs(d.deltaY)) return true;
    const y = holdTop(lenis.targetScroll, d.deltaY); if (y > 0 || d.deltaY <= 0) { d.deltaY = y; return true; }
    if (d.event.cancelable) d.event.preventDefault(); return false;
  } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const el = document.querySelector(a.getAttribute('href')); if (!el) return;
    e.preventDefault(); lenis.scrollTo(el, { offset: 0 });
  }));
}

// ---------- word-by-word reveal (Apple-style) ----------
document.querySelectorAll('[data-reveal-words]').forEach((el) => {
  const isJa = el.lang !== 'en';
  const html = el.innerHTML.split(/(<br>)/);
  el.innerHTML = html.map((chunk) => chunk === '<br>' ? chunk
    : (isJa ? chunk.split(/(?<=[、。])/) : chunk.split(/(\s+)/))
        .map((w) => /^\s+$/.test(w) ? w : `<span class="w">${w}</span>`).join('')).join('');
  const words = el.querySelectorAll('.w');
  ScrollTrigger.create({
    trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true,
    onUpdate: (s) => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); },
  });
  if (reduced) words.forEach((w) => w.classList.add('on'));
});

// ---------- ヘッダー・トップ・ハイライト・closer look（簡易版） ----------
({ holdTop } = initTop({ reduced }));

// nav highlight
document.querySelectorAll('.bar-nav > a').forEach((a) => {
  ScrollTrigger.create({ trigger: a.getAttribute('href'), start: 'top 50%', end: 'bottom 50%', onToggle: (st) => a.classList.toggle('is-active', st.isActive) });
});

// アプリの紹介に入ったら、ページ全体を暗い面に切り替える（MacBook Pro のページのように）
const themeMeta = document.querySelector('meta[name="theme-color"]');
ScrollTrigger.create({
  trigger: '#app', start: 'top 55%', end: 'bottom 45%',
  onToggle: (st) => {
    document.documentElement.classList.toggle('is-dark', st.isActive);
    themeMeta?.setAttribute('content', st.isActive ? '#000000' : '#f5f5f7');
  },
});
