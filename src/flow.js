// どのページでも使うスクロールの動き：なめらかなスクロールと、読むにつれて濃くなる文字
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

// hold(今の行き先, 動かす量)：途中で止めたい場面があるページだけが渡す
export function smoothScroll({ reduced, hold = null }) {
  if (reduced) return;
  const lenis = new Lenis({ lerp: 0.11, virtualScroll: (d) => {
    if (!hold || !d.event.type.includes('wheel') || d.event.ctrlKey || Math.abs(d.deltaX) >= Math.abs(d.deltaY)) return true;
    const y = hold(lenis.targetScroll, d.deltaY); if (y > 0 || d.deltaY <= 0) { d.deltaY = y; return true; }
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

// 日本語は 、。 ごと、英語は単語ごと。言語を切り替えたら組み直す（initBar のあとに呼ぶ）
export function revealWords({ reduced }) {
  const list = [...document.querySelectorAll('[data-reveal-words]')].map((el) => {
    let p = reduced ? 1 : 0, words = [];
    const paint = () => { const n = Math.round(p * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); };
    const build = () => {
      const en = el.lang === 'en' || (el.dataset.en && document.documentElement.lang === 'en');
      el.innerHTML = el.innerHTML.split(/(<br>)/).map((c) => (c === '<br>' ? c : (en ? c.split(/(\s+)/) : c.split(/(?<=[、。])/))
        .map((w) => (!w || /^\s+$/.test(w) ? w : `<span class="w">${w}</span>`)).join(''))).join('');
      words = [...el.querySelectorAll('.w')]; paint();
    };
    build();
    if (!reduced) ScrollTrigger.create({ trigger: el, start: 'top 80%', end: 'bottom 45%', onUpdate: (s) => { p = s.progress; paint(); }, onRefresh: (s) => { p = s.progress; paint(); } });
    return { el, build };
  });
  document.addEventListener('langchange', () => { list.forEach((r) => { if (r.el.dataset.en) r.build(); }); ScrollTrigger.refresh(); });
}
