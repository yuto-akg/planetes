// 寄り道：読みたい人だけが読む、作者の頭の中のメモ
import './style.css';
import './yorimichi.css';

// 言語は、前のページで選んだものを引き継ぐ（決まりは bar.js と同じ。メモは日本語のまま）
const get = (k, v) => { try { return sessionStorage.getItem(`lang-${k}`) || v; } catch { return v; } };
if (get('text', 'ja') === 'en') {
  document.documentElement.lang = 'en';
  document.querySelectorAll('[data-en]').forEach((el) => { if (el.matches('h1') && get('titles', 'en') === 'ja') el.lang = 'ja'; else el.innerHTML = el.dataset.en; });
}

// 手元の明かり：マウスのまわりだけ、少し明るくする
if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => {
  document.body.style.setProperty('--x', `${e.clientX}px`); document.body.style.setProperty('--y', `${e.clientY}px`);
}, { passive: true });
