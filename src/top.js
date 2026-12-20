// 簡易版のヘッダー・トップ・ハイライト・closer look の操作
import { initBar } from './bar.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
const loadScenes = () => import('./scenes.js');   // 3D は後から読み込む

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
const TRY = new URLSearchParams(location.search);
const clamp01 = gsap.utils.clamp(0, 1);

const COLOR = { black: ['黒', 'Black'], white: ['白', 'White'] };
// カラーの最後の一文：選んだ色に合わせて変える
const colorNow = (b, d) => [`こちらは、${COLOR[b][0]}いボディに${COLOR[d][0]}い文字盤です。`, `This one has a ${b} body and a ${d} dial.`];
// 部品名（日・英）と一言（日・英）
const PART_NOTE = {
  Shell: ['外装', 'Shell', '75.5 mm の八角形。外装だけ外せます。', 'A 75.5 mm octagon that lifts off on its own.'],
  Dial: ['文字盤', 'Dial', '直径 60 mm。小歯車と軸まで一体です。', '60 mm wide, with its pinion and shaft in one piece.'],
  SectorP: ['歯車', 'Gear', 'サーボの動きを 3.3 倍にして伝えます。', 'Turns a small servo move into one 3.3 times larger.'],
  AtomLite: ['マイコン', 'ATOM Lite', 'ATOM Lite。角度を受け取る、小さなコンピューター。', 'A small computer that receives the angle over Wi-Fi.'],
  Lid: ['中板', 'Mid plate', 'ATOM Lite と歯車を支える板。ネジ 4 本で留めます。', 'Holds the ATOM Lite and gears. Fixed with four screws.'],
  Servo: ['サーボ', 'Servo', '文字盤を動かす小さなモーター。', 'The small motor that moves the dial.'],
  Battery: ['電池', 'Battery', '乾電池ボックス。底のスイッチで電源オン。', 'A battery box with a switch on the bottom.'],
  Base: ['土台', 'Base', 'すべてを支える底の部品。', 'The foundation for everything else.'],
};
const NOTE0 = ['部品を選ぶと、それだけが残ります。', 'Pick a part to single it out.'];
// [場面, ボタン名（日・英）, 説明（日・英）]。説明は「ボタン名。」のあとに続く
const ITEMS = [
  ['size', 'サイズと重さ', 'Size and weight', '手のひらにのる、75.5 mm の八角形です。厚さは 43.1 mm、重さは 149.1 g です。<small>（電池を含む）</small>', 'A 75.5 mm octagon that sits in your palm. It’s 43.1 mm thick and weighs 149.1 g. <small>(With batteries)</small>'],
  ['colors', 'カラー', 'Color', '黒か、白か。組み合わせは4通りです。', 'Black or white. Four ways to mix.'],
  ['modular', '分解できるデザイン', 'Modular design', '8つの部品を、ネジだけで留めています。分けられる。直せる。また組み立てられる。', 'Eight parts, held together only by screws. Take it apart. Fix it. Put it back together.'],
  ['dial', '文字盤', 'Dial', '赤い三角が、目的地の方角です。細やかな凹凸が、光を拾います。', 'The red triangle is the direction of your destination. A fine texture catches the light.'],
  ['gears', '歯車', 'Gears', '文字盤を1周させるための機構です。約108°の動きを、60歯と18歯で360°に広げます。', 'The mechanism that takes the dial all the way around. With 60 teeth and 18, about 108° becomes 360°.'],
  ['servo', 'サーボ', 'Servo', '文字盤を動かす、小さなモーターです。SG92R を使っています。', 'The small motor that moves the dial. It’s an SG92R.'],
  ['brain', 'マイコン', 'Microcontroller', 'スマホから届いた角度を受け取り、サーボを動かします。24 mm 角の ATOM Lite です。', 'It receives the angle from your phone and moves the servo. It’s a 24 mm ATOM Lite.'],
  ['power', '電源', 'Power', '電源は乾電池。底のスイッチを入れるだけです。', 'Runs on dry batteries. Just flip the switch underneath.'],
  ['app', 'アプリ', 'App', '目的地の方角が、一目でわかります。スマホの向きを変えても、赤い三角は目的地を指したままです。<small>（動きはイメージです）</small>', 'See the direction of your destination at a glance. Turn your phone, and the red triangle keeps pointing there. <small>(Simulated)</small>'],
];
const swatches = (k, label, en) => `<div class="sw" data-k="${k}"><b data-en="${en}">${label}</b><div>
  <button type="button" class="k" data-c="black" aria-pressed="true" aria-label="${label}：黒"></button>
  <button type="button" class="w" data-c="white" aria-pressed="false" aria-label="${label}：白"></button></div><span data-en="Black">黒</span></div>`;
const EXTRA = {
  colors: swatches('body', 'ボディ', 'Body') + swatches('dial', '文字盤', 'Dial'),
  modular: `<div class="seg" role="group" aria-label="並べ方"><button type="button" data-ax="v" aria-pressed="true" data-en="Vertical">縦</button><button type="button" data-ax="h" aria-pressed="false" data-en="Horizontal">横</button><button type="button" data-ax="d" aria-pressed="false" data-en="Diagonal">斜め</button></div>
    <div class="pl">${Object.entries(PART_NOTE).map(([k, n]) => `<button type="button" data-p="${k}" aria-pressed="false" data-en="${n[1]}">${n[0]}</button>`).join('')}</div>
    <p class="pl-note" aria-live="polite" data-en="${NOTE0[1]}">${NOTE0[0]}</p>`,
  app: '<a class="cl-link" href="#app" data-en="More about the app">アプリを詳しく見る</a>',
};

export function initTop({ reduced }) {
  let S = null;   // 3D の準備ができたら入る

  // ---- closer look の一覧を組み立てる ----
  const ui = $('#closer-ui');
  ui.innerHTML = ITEMS.map(([id, ja, en, textJa, textEn]) => `<li class="cl" data-id="${id}"><button type="button" class="cl-btn" aria-expanded="false" aria-controls="cl-${id}"><span data-en="${en}">${ja}</span></button>
    <div class="cl-body" id="cl-${id}"><p><span data-en="<b>${en}.</b> ${textEn}"><b>${ja}。</b>${textJa}</span>${id === 'colors' ? ' <span class="cl-now" aria-live="polite" data-en=""></span>' : ''}</p>${EXTRA[id] || ''}</div></li>`).join('');

  const { setText } = initBar({ reduced });   // 言語の切り替えと Mark の一覧（上の一覧を組み立てたあとに呼ぶ）

  setText($('.cl-now', ui), ...colorNow('black', 'black'));

  // ---- トップ：光と本体は scenes.js が描く。ここでは文字の位置と、ヘッダーの白黒だけを合わせる ----
  const top = $('#hero'), word = $('.top-word'), bar = $('#bar'); let heroP = reduced ? 1 : 0, dark = null, heldAt = 0, litAt = 0, linkDark = false;   // linkDark: 「アプリの針と、本物の針」の黒い場面にいる
  const night = (on) => { if (on !== dark) { dark = on; bar.classList.toggle('on-black', on || linkDark); $('meta[name="theme-color"]')?.setAttribute('content', on ? '#000000' : '#f5f5f7'); } };
  const LIT = 2.256 / 3.6;   // トップの長さ 360svh のうち、光が明けるまでの分。残りは明けた画面のまま止まる
  // 試し（?auto）：開いたら、ひとりでに始まる。途中でスクロールしたら早回しにして、すぐ先へ進めるようにする
  const auto = !reduced && TRY.has('auto'), AUTO = +TRY.get('auto') || 5; let hurry = false, tick = () => {};
  const playHero = () => {
    if (scrollY > innerHeight * 0.5) { onHero(1); return; }   // ページの途中で開き直したときは、明けた状態にする
    gsap.ticker.remove(tick); hurry = false; litAt = heldAt = 0; let q = 0, wait = 0.3; S.hero.P = 0; onHero(0); dark = null;
    tick = (_, ms) => { const dt = Math.min(0.1, ms / 1000); if (document.hidden) return; if (wait > 0 && !hurry) { wait -= dt; return; } q = Math.min(1, q + dt / AUTO * (hurry ? 4 : 1)); onHero(q < 1 ? q * LIT : 1); if (q >= 1) gsap.ticker.remove(tick); };
    gsap.ticker.add(tick); addEventListener('scroll', () => { hurry = true; }, { once: true });
  };
  top.classList.toggle('is-auto', auto); document.documentElement.classList.add('tri-cursor');
  const onHero = (p) => { heroP = p; if (S) S.hero.p = clamp01(p / LIT); bar.classList.toggle('is-clear', p < 1); if (p >= 1) night(false); };
  const drawHero = ({ p, word: w }) => {
    litAt = p > 0.97 ? litAt || performance.now() : 0;
    word.style.setProperty('--s', w.s); word.style.setProperty('--ty', `calc(-50% - ${w.y * 100}svh)`); word.style.setProperty('--m', clamp01((p - 0.86) / 0.11));
    top.style.setProperty('--cue', auto ? clamp01((p - 0.97) / 0.03) : clamp01(1 - p / 0.05)); if (heroP < 1) night(p < 0.56);   // 画面の上まで光が届いたら、ヘッダーの文字を黒に
  };
  // 勢いよくスクロールしても、明けた画面を一度見せてから次へ進める（ホイール・トラックパッド）。
  // 光が明けきって 0.9 秒たつか、止めてから 2.5 秒たったら通す
  const holdTop = (target, delta) => {
    const end = top.offsetTop + top.offsetHeight - innerHeight, now = performance.now();
    if (!S || reduced || delta <= 0 || target > end + 1) return delta;
    if (target + delta < end) { heldAt = 0; return delta; }
    heldAt ||= now; if (auto) { hurry = true; return (litAt && now - litAt > 300) || now - heldAt > 2500 ? delta : 0; }
    return (litAt && now - litAt > 900) || now - heldAt > 2500 ? delta : Math.max(0, end - target);
  };
  const STEPS = [0.09, 0.195, 0.315, 0.475, 0.575, 0.88], steps = $$('.reveal-cap li');   // 字幕が替わる位置。link-scene.js の動きに合わせる
  let revealP = reduced ? 1 : 0;
  // スクロールの量（画面の高さ何枚分か）→ 場面の進み具合。組み立て（0.565〜0.87）だけ、ほかの約 2 倍ゆっくり進める
  const RUN = 9.4, pace = (s) => { const x = s * RUN; return x < 3.955 ? x / 7 : x < 8.49 ? 0.565 + (x - 3.955) / 4.535 * 0.305 : Math.min(1, 0.87 + (x - 8.49) / 7); };
  const drawReveal = (p) => {
    revealP = p; if (S) S.reveal.p = p;
    const el = $('#reveal'), now = STEPS.findLastIndex((s) => p >= s); el.style.setProperty('--k', clamp01((p - 0.56) / 0.06)); el.classList.toggle('is-light', p > 0.59);
    steps.forEach((li, i) => li.classList.toggle('is-on', i === now)); el.classList.toggle('is-end', now === steps.length - 1);
  };
  drawReveal(revealP);
  if (!reduced) ScrollTrigger.create({ trigger: '#reveal', start: 'top 26px', end: () => `+=${innerHeight * 4.33}`, onToggle: (st) => { linkDark = st.isActive; bar.classList.toggle('on-black', linkDark || !!dark); } });
  if (!reduced) ScrollTrigger.create({ trigger: '#reveal', start: 'top top', end: 'bottom bottom', onUpdate: (st) => drawReveal(pace(st.progress)), onRefresh: (st) => drawReveal(pace(st.progress)) });
  if (auto) { /* 時間で進める（playHero） */ } else if (!reduced) ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom bottom', onUpdate: (st) => onHero(st.progress), onRefresh: (st) => onHero(st.progress) });
  else night(false);

  // ---- しくみ：スクロールに合わせてサーボと文字盤が回る ----
  // 外装の取り替え：画面を止めて、スクロールに合わせて進める
  let modP = 0; const onMod = (st) => { modP = st.progress; if (S) S.mod.p = modP; };
  if (!reduced) ScrollTrigger.create({ trigger: '.mod', start: 'top top', end: 'bottom bottom', onUpdate: onMod, onRefresh: onMod });
  let gearP = reduced ? 1 : 0; const gearS = $('#gear-s'), gearD = $('#gear-d');
  const drawGear = (turn) => { gearS.textContent = Math.round(turn * 108); gearD.textContent = Math.round(turn * 360); };
  if (!reduced) ScrollTrigger.create({ trigger: '.gear-run', start: 'top top', end: 'bottom bottom', onUpdate: (st) => { gearP = st.progress; if (S) S.gear.p = gearP; }, onRefresh: (st) => { gearP = st.progress; if (S) S.gear.p = gearP; } });
  else drawGear(1);

  // ---- ハイライト：自動で次へ。点・再生ボタン・横スクロールで操作 ----
  const track = $('.hl-track'), cards = $$('.hl'), dotsBox = $('.hl-dots'), play = $('.hl-play');
  dotsBox.innerHTML = cards.map((_, i) => `<button type="button" aria-label="${i + 1} 枚目"><i></i></button>`).join('');
  const dots = $$('button', dotsBox); let cur = 0, playing = !reduced, inView = false, movingUntil = 0;
  const ICON = { pause: '<svg viewBox="0 0 18 18"><path d="M4 2h3.6v14H4zM10.4 2H14v14h-3.6z"/></svg>', play: '<svg viewBox="0 0 18 18"><path d="M4 2l12 7-12 7z"/></svg>' };
  const mark = () => dots.forEach((d, i) => { d.setAttribute('aria-current', String(i === cur)); });
  const setPlay = (v) => { playing = v; play.innerHTML = v ? ICON.pause : ICON.play; play.setAttribute('aria-label', v ? '一時停止' : '再生'); };
  const go = (i) => { const c = cards[i]; track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' }); };
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  play.addEventListener('click', () => setPlay(!playing));
  let st;
  track.addEventListener('scroll', () => {
    clearTimeout(st); st = setTimeout(() => {
      const mid = track.scrollLeft + track.clientWidth / 2, off = (c) => Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      const i = cards.reduce((b, c, k) => (off(c) < off(cards[b]) ? k : b), 0);
      if (i !== cur) { cur = i; if (S) S.hl[i].t = 0; mark(); }
    }, 90);
  });
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.4 }).observe(track);
  setPlay(playing); mark();
  gsap.ticker.add(() => {
    if (!S) return;
    S.hl.forEach((v, i) => { v.paused = !playing || !inView || i !== cur; });
    const v = S.hl[cur], p = Math.min(1, v.t / v.dur); dots[cur].style.setProperty('--p', p);
    if (p >= 1 && playing && inView && performance.now() > movingUntil) { movingUntil = performance.now() + 1500; go((cur + 1) % cards.length); }
  });

  // ---- closer look ----
  const items = $$('.cl', ui), parts = $$('.pl button'), segs = $$('.seg button'), note = $('.pl-note');
  const select = (id) => {
    items.forEach((li) => { const on = li.dataset.id === id; li.classList.toggle('is-on', on); $('.cl-btn', li).setAttribute('aria-expanded', String(on)); });
    press(parts, null); setText(note, ...NOTE0); S?.closer.go(id || 'whole');   // null: 全部閉じて、本体の全体に戻る
  };
  items.forEach((li) => $('.cl-btn', li).addEventListener('click', () => select(li.classList.contains('is-on') ? null : li.dataset.id)));
  const color = { body: 'black', dial: 'black' };
  $$('.sw').forEach((row) => $$('button', row).forEach((b) => b.addEventListener('click', () => {
    if (color[row.dataset.k] === b.dataset.c) return;
    color[row.dataset.k] = b.dataset.c; press($$('button', row), b); setText($('span', row), ...COLOR[b.dataset.c]); setText($('.cl-now', ui), ...colorNow(color.body, color.dial)); S?.closer.colors(color.body, color.dial);
  })));
  segs.forEach((b) => b.addEventListener('click', () => { press(segs, b); S?.closer.axis(b.dataset.ax); }));
  parts.forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true', n = PART_NOTE[b.dataset.p];
    press(parts, on ? b : null); S?.closer.part(on ? b.dataset.p : null); setText(note, ...(on ? [n[2], n[3]] : NOTE0));
  }));
  select('size');

  loadScenes().then((m) => m.initScenes({ reduced })).then((s) => { S = s; window.__proto = s; s.hero.onDraw = drawHero; s.gear.onDraw = drawGear; s.gear.p = gearP; s.mod.p = modP; onHero(heroP); drawReveal(revealP); top.classList.add('is-ready'); if (auto) playHero();
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('size')) import('./tune.js').then((m) => m.tuneWord(word, top)); })
    .catch((e) => { console.error('[PLANETES] 3D failed', e); top.classList.add('is-flat'); night(false); ScrollTrigger.refresh(); });   // 3D が使えないときは、明るい画面に文字だけを出す
  return { holdTop };
}
