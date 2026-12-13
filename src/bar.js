// ヘッダーの動き：言語の切り替えと Mark の一覧。どのページでも同じものを使う
import { initMarks } from './marks.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));

export function initBar({ reduced }) {
  // ---- 言語：data-en を持つ要素だけ入れ替える ----
  const setText = (el, ja, en) => { el.dataset.ja = ja; el.dataset.en = en; el.innerHTML = document.documentElement.lang === 'en' ? en : ja; };
  $$('[data-en]').forEach((el) => { el.dataset.ja = el.innerHTML; });
  const langs = $$('.lang button');
  langs.forEach((b) => b.addEventListener('click', () => {
    document.documentElement.lang = b.dataset.lang; press(langs, b); try { sessionStorage.setItem('lang', b.dataset.lang); } catch {}
    $$('[data-en]').forEach((el) => { el.innerHTML = b.dataset.lang === 'en' ? el.dataset.en : el.dataset.ja; });
    document.dispatchEvent(new Event('langchange'));   // 文字を組み直す場面へ知らせる
  }));
  let saved; try { saved = sessionStorage.getItem('lang'); } catch {}   // ページを移っても言語を保つ
  if (saved === 'en') langs.find((b) => b.dataset.lang === 'en')?.click();

  // ---- Mark の一覧：カーソルで開く。タップとキーボードでも開く ----
  const mk = $('#bar-mark'), mb = $('button', mk), marks = initMarks($('#flyout'), { reduced }); let timer;
  const open = (v) => { clearTimeout(timer); mk.classList.toggle('is-open', v); mb.setAttribute('aria-expanded', String(v)); if (!v) marks.close(); };
  let byMouse = false;
  mk.addEventListener('pointerenter', (e) => { byMouse = e.pointerType === 'mouse'; if (byMouse) open(true); });
  mk.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { byMouse = false; timer = setTimeout(() => open(false), 180); } });
  mb.addEventListener('click', () => open(byMouse || !mk.classList.contains('is-open')));
  $$('a', mk).forEach((a) => a.addEventListener('click', () => open(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mk.classList.contains('is-open')) { open(false); mb.focus(); } });
  addEventListener('pointerdown', (e) => { if (!mk.contains(e.target)) open(false); });
  return { setText };
}
