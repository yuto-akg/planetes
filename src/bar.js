// ヘッダーの動き：言語の切り替えと Mark の一覧。どのページでも同じものを使う
import { initMarks } from './marks.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initBar({ reduced }) {
  // ---- 言語：文章（data-en）と、英語で書いた見出し（data-tja）を、別々に切り替える ----
  // 日本語で書いた見出しは、見出しも文章も English のときだけ英語にする
  const root = document.documentElement, state = { titles: 'en', text: 'ja' }, isTitle = (el) => el.matches('h1, h2, h3');
  const paint = (el) => { const en = state.text === 'en' && (state.titles === 'en' || !isTitle(el)); el.innerHTML = en ? el.dataset.en : el.dataset.ja; if (isTitle(el)) el.lang = en ? 'en' : 'ja'; };
  const setText = (el, ja, en) => { el.dataset.ja = ja; el.dataset.en = en; paint(el); };
  const texts = $$('[data-en]'), titles = $$('[data-tja]'), lang = $('#lang'), lb = $('.lang-btn', lang), menu = $('#lang-menu'), langs = $$('[data-k]', menu);
  texts.forEach((el) => { el.dataset.ja = el.innerHTML; }); titles.forEach((el) => { el.dataset.ten = el.innerHTML; });
  const apply = () => {
    root.lang = state.text; texts.forEach(paint);
    titles.forEach((el) => { const ja = state.titles === 'ja'; el.innerHTML = ja ? el.dataset.tja : el.dataset.ten; el.lang = ja ? 'ja' : 'en'; });
    langs.forEach((b) => b.setAttribute('aria-pressed', String(state[b.dataset.k] === b.dataset.v)));
  };
  langs.forEach((b) => b.addEventListener('click', () => {
    state[b.dataset.k] = b.dataset.v; apply(); try { sessionStorage.setItem(`lang-${b.dataset.k}`, b.dataset.v); } catch {}
    document.dispatchEvent(new Event('langchange'));   // 文字を組み直す場面へ知らせる
  }));
  try { for (const k in state) { const v = sessionStorage.getItem(`lang-${k}`); if (v === 'en' || v === 'ja') state[k] = v; } } catch {}   // ページを移っても言語を保つ
  apply();
  const langOpen = (v) => { menu.hidden = !v; lb.setAttribute('aria-expanded', String(v)); };
  lb.addEventListener('click', () => langOpen(menu.hidden));
  addEventListener('pointerdown', (e) => { if (!lang.contains(e.target)) langOpen(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { langOpen(false); lb.focus(); } });

  // ---- Mark の一覧：カーソルで開く。タップとキーボードでも開く ----
  const mk = $('#bar-mark'), mb = $('button', mk), marks = initMarks($('#flyout'), { reduced }); let timer;
  const open = (v) => { clearTimeout(timer); mk.classList.toggle('is-open', v); mb.setAttribute('aria-expanded', String(v)); if (v) marks.open(); else marks.close(); };
  let byMouse = false;
  mk.addEventListener('pointerenter', (e) => { byMouse = e.pointerType === 'mouse'; if (byMouse) open(true); });
  mk.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { byMouse = false; timer = setTimeout(() => open(false), 180); } });
  mb.addEventListener('click', () => open(byMouse || !mk.classList.contains('is-open')));
  $$('a', mk).forEach((a) => a.addEventListener('click', () => open(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mk.classList.contains('is-open')) { open(false); mb.focus(); } });
  addEventListener('pointerdown', (e) => { if (!mk.contains(e.target)) open(false); });
  // ---- 今いる場所：ページ、または読んでいる見出しの項目だけを濃くする ----
  const clean = (u) => new URL(u, location.href).pathname.replace(/\.html$/, '').replace(/\/(index)?$/, ''), here = clean(location.href);
  const logo = $('.bar-logo'), links = $$('.bar-nav > a'), mine = links.filter((a) => a.hash && clean(a.href) === here);
  const page = /\/mark\d+$/.test(here) ? mb : clean(logo.href) === here ? logo : links.find((a) => !a.hash && clean(a.href) === here);
  const mark = (on) => [logo, mb, ...links].forEach((e) => { if (e === on) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); });
  mark(page); let reading = null;
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) reading = e.target.id; else if (reading === e.target.id) reading = null; });
    mark(mine.find((a) => a.hash.slice(1) === reading) || page);
  }, { rootMargin: '-50% 0px -50% 0px' });
  mine.forEach((a) => { const s = document.getElementById(a.hash.slice(1)); if (s) io.observe(s); });
  return { setText };
}
