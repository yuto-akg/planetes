// PLANETES のページ：Mark の比較、生まれるまで、なぜコンパスなのか
import './style.css';
import './proto.css';
import './planetes.css';
import { initBar } from './bar.js';
import { smoothScroll, revealWords } from './flow.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
smoothScroll({ reduced });
initBar({ reduced });
revealWords({ reduced });

// 寄り道の入口。言語を替えると本文ごと組み直されるので、ページ全体で受ける
const alley = document.getElementById('alley');
let from = null;
const leave = () => { if (!alley.open || alley.classList.contains('is-out')) return; alley.classList.add('is-out'); setTimeout(() => { alley.close(); alley.classList.remove('is-out'); from?.focus({ preventScroll: true }); }, reduced ? 0 : 600); };
document.addEventListener('click', (e) => {
  const a = e.target.closest('.stray'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); from = a; alley.showModal();
});
alley.querySelector('button').addEventListener('click', leave);
alley.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
addEventListener('pageshow', (e) => { if (e.persisted && alley.open) alley.close(); });   // 「戻る」で帰ってきたとき、暗いままにしない
