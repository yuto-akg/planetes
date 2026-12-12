import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { PARTS } from './parts.js';
import { initFilm } from './film.js';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => innerWidth < 760;

// ---------- smooth scroll ----------
if (!reduced) {
  const lenis = new Lenis({ lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const el = document.querySelector(a.getAttribute('href')); if (!el) return;
    e.preventDefault(); lenis.scrollTo(el, { offset: 0 });
  }));
}

// ---------- hero intro: one orchestrated moment ----------
gsap.to('.hero-word span', { opacity: 1, y: 0, duration: 1.4, ease: 'expo.out', stagger: 0.07, delay: 0.25 });
gsap.from('.hero-copy > *', { opacity: 0, y: 16, duration: 1.2, ease: 'power3.out', stagger: 0.12, delay: 0.9 });

// bar appears once you leave the hero
const bar = document.getElementById('bar');
ScrollTrigger.create({ trigger: '#hero', start: 'bottom 85%', onEnter: () => bar.classList.add('is-shown'), onLeaveBack: () => bar.classList.remove('is-shown') });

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

// ---------- film（動きを減らす設定では静止画のまま） ----------
if (!reduced) initFilm(document.getElementById('look'));

// ---------- 3D ----------
const canvas = document.getElementById('gl');
const stage = document.querySelector('.stage');
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

if (!hasGL) {
  stage.querySelector('.stage-fallback').hidden = false;
} else {
  import('./scene.js').then(({ createScene }) => createScene(canvas, { reduced })).then((s3) => {
    canvas.classList.add('is-ready');
    window.__planetes = s3;
    const heroView = () => s3.setView({ az: 0.62, el: 0.5, dist: 0.36, target: [0, 0.02, 0], shiftY: mobile() ? -0.08 : -0.11 });
    heroView();

    // 分解の見せ方。p = #inside の進み具合（0〜1）、戻り値 = 分解の度合い
    const insideView = (p) => {
      const e = gsap.utils.clamp(0, 1, (p - 0.08) / 0.72);
      s3.setExplode(e);
      s3.setView({
        az: 0.62 - p * 1.1, el: 0.3 + e * 0.08, dist: 0.34 + e * 0.4,
        target: [0, 0.022 + e * 0.075, 0],
        shiftX: mobile() ? 0 : 0.17, shiftY: mobile() ? -0.2 : 0, idle: false,
      });
      return e;
    };

    // canvas only matters while hero / inside / teardown are on screen
    const zones = ['#hero', '#inside', '#teardown'];
    const visible = new Set();
    const sync = () => {
      const on = visible.size > 0;
      s3.setActive(on);
      gsap.to(canvas, { opacity: on ? 1 : 0, duration: 0.5, overwrite: true });
    };
    const zoneTriggers = zones.map((z) => ScrollTrigger.create({
      // #inside は、直前の映像が画面から抜けるころに 3D を出す（本体が二重に見えないように）
      trigger: z, start: z === '#inside' ? 'top 20%' : 'top bottom', end: 'bottom top',
      onToggle: (st) => { if (z === '#inside' && st.direction > 0 && st.isActive) { s3.setMode('inside'); insideView(0); } st.isActive ? visible.add(z) : visible.delete(z); sync(); },
    }));
    // 途中の位置で開いた・再読み込みしたときも、今いる場所に合わせて出し分ける
    ScrollTrigger.refresh();
    zoneTriggers.forEach((st, i) => { if (st.isActive) visible.add(zones[i]); }); sync();

    ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom top', onEnterBack: () => { s3.setMode('hero'); s3.setExplode(0); heroView(); } });

    // inside: scroll scrubs the explode, steps light up in order
    const steps = document.querySelectorAll('.inside-steps li');
    ScrollTrigger.create({
      trigger: '#inside', start: 'top top', end: 'bottom bottom', scrub: true,
      onEnter: () => s3.setMode('inside'), onEnterBack: () => s3.setMode('inside'),
      onUpdate: (st) => {
        const e = insideView(st.progress);
        steps.forEach((li, i) => li.classList.toggle('on', e >= i * 0.24 + 0.02));
      },
    });

    // teardown: buttons pick a part; drag to orbit
    const card = { name: document.getElementById('part-name'), body: document.getElementById('part-body'), spec: document.getElementById('part-spec') };
    const pills = document.querySelectorAll('.teardown-pills button');
    const choose = (key) => {
      pills.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === key)));
      const d = PARTS[key];
      card.name.textContent = d.name; card.body.textContent = d.body;
      card.spec.innerHTML = d.spec.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
      s3.focus(key);
    };
    pills.forEach((b) => b.addEventListener('click', () => choose(b.dataset.part)));
    ScrollTrigger.create({
      trigger: '#teardown', start: 'top 55%', end: 'bottom 45%',
      onToggle: (st) => {
        stage.classList.toggle('is-interactive', st.isActive);
        if (st.isActive) { s3.setMode('teardown'); choose(document.querySelector('.teardown-pills [aria-pressed="true"]')?.dataset.part || 'all'); }
      },
    });
  }).catch((err) => {
    console.error('[PLANETES] 3D failed', err);
    stage.querySelector('.stage-fallback').hidden = false;
  });
}

// nav highlight
document.querySelectorAll('.bar-nav a').forEach((a) => {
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
