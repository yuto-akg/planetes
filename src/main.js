// Mark 1 のページ
import './style.css';
import './proto.css';
import './sections.css';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { smoothScroll, revealWords } from './flow.js';
import { playInView } from './clips.js';
import { initTop } from './top.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let holdTop = null;   // top.js が用意する
smoothScroll({ reduced, hold: (...a) => (holdTop ? holdTop(...a) : a[1]) });
({ holdTop } = initTop({ reduced }));   // ヘッダーと 3D の場面
revealWords({ reduced });
playInView({ reduced });

// ヘッダーの今いる場所
document.querySelectorAll('.bar-nav > a[href^="#"]').forEach((a) => {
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
