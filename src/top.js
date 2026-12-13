// 簡易版のヘッダー・トップ・ハイライト・closer look の操作
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
const loadScenes = () => import('./scenes.js');   // 3D は後から読み込む

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
const clamp01 = gsap.utils.clamp(0, 1);

const COLOR = { black: 'Black', white: 'White' };
// 部品名（日・英）と一言（日・英）
const PART_NOTE = {
  Shell: ['外装', 'Shell', '75.5 mm の八角形。外装だけ外せます。', 'A 75.5 mm octagon that lifts off on its own.'],
  Dial: ['文字盤', 'Dial', '直径 60 mm。小歯車と軸まで一体です。', '60 mm wide, with its pinion and shaft in one piece.'],
  SectorP: ['歯車', 'Gear', 'サーボの動きを 3.3 倍にして伝えます。', 'Turns a small servo move into one 3.3 times larger.'],
  AtomLite: ['ATOM Lite', 'ATOM Lite', 'Wi-Fi で角度を受け取る頭脳。', 'The brain. It receives the angle over Wi-Fi.'],
  Lid: ['中板', 'Mid plate', '頭脳と歯車を支える板。ネジ 4 本で留めます。', 'Holds the brain and gears. Fixed with four screws.'],
  Servo: ['サーボ', 'Servo', '針を動かす小さなモーター。', 'The small motor that moves the needle.'],
  Battery: ['電池', 'Battery', '乾電池ボックス。底のスイッチで電源オン。', 'A battery box with a switch on the bottom.'],
  Base: ['土台', 'Base', 'すべてを支える底の部品。', 'The foundation for everything else.'],
};
const NOTE0 = ['部品を選ぶと、それだけが残ります。', 'Pick a part to single it out.'];
const ITEMS = [
  ['colors', 'Colors', '<b>Colors.</b> 筐体と文字盤を、黒と白から。組み合わせは 4 通り。', '<b>Colors.</b> Black or white, for the body and the dial. Four ways to mix.'],
  ['modular', 'Modular Design', '<b>Modular Design.</b> 8 つの部品をネジで組み立て。直したい部品だけ取り替えられます。', '<b>Modular Design.</b> Eight parts, held by screws. Replace only the one you need.'],
  ['dial', 'Dial', '<b>Dial.</b> 細かな凹凸が光を拾う文字盤。赤い三角が、目的地の方角です。', '<b>Dial.</b> A fine texture that catches the light. The red triangle is your direction.'],
  ['gears', 'Gears', '<b>Gears.</b> 60 歯と 18 歯。約 108° 動かすだけで、針が 1 周します。', '<b>Gears.</b> 60 teeth meet 18. A 108° move takes the needle all the way around.'],
  ['servo', 'Servo', '<b>Servo.</b> SG92R。針を動かす、小さなモーターです。', '<b>Servo.</b> SG92R, the small motor behind the needle.'],
  ['brain', 'Brain', '<b>Brain.</b> 24 mm 角の ATOM Lite。スマホから Wi-Fi で角度を受け取ります。', '<b>Brain.</b> A 24 mm ATOM Lite. It gets the angle from your phone over Wi-Fi.'],
  ['power', 'Power', '<b>Power.</b> 電源は乾電池。底のスイッチを入れるだけです。', '<b>Power.</b> Runs on dry batteries. Just flip the switch underneath.'],
  ['app', 'App', '<b>App.</b> スマホが方角を計算し、Mark 1 の針が向きます。<small>（動きはイメージです）</small>', '<b>App.</b> Your phone works out the direction. Mark 1 points to it. <small>(Simulated)</small>'],
];
const swatches = (k, label) => `<div class="sw" data-k="${k}">${label}<div>
  <button type="button" class="k" data-c="black" aria-pressed="true" aria-label="${label} Black"></button>
  <button type="button" class="w" data-c="white" aria-pressed="false" aria-label="${label} White"></button></div><span>Black</span></div>`;
const EXTRA = {
  colors: swatches('body', 'Body') + swatches('dial', 'Dial'),
  modular: `<div class="seg" role="group" aria-label="並べ方"><button type="button" data-ax="v" aria-pressed="true" data-en="Vertical">縦</button><button type="button" data-ax="h" aria-pressed="false" data-en="Horizontal">横</button><button type="button" data-ax="d" aria-pressed="false" data-en="Diagonal">斜め</button></div>
    <div class="pl">${Object.entries(PART_NOTE).map(([k, n]) => `<button type="button" data-p="${k}" aria-pressed="false" data-en="${n[1]}">${n[0]}</button>`).join('')}</div>
    <p class="pl-note" aria-live="polite" data-en="${NOTE0[1]}">${NOTE0[0]}</p>`,
  app: '<a class="cl-link" href="#app" data-en="More about the app">アプリを詳しく見る</a>',
};

export function initTop({ reduced }) {
  let S = null;   // 3D の準備ができたら入る

  // ---- closer look の一覧を組み立てる ----
  const ui = $('#closer-ui');
  ui.innerHTML = ITEMS.map(([id, label, ja, en]) => `<li class="cl" data-id="${id}"><button type="button" class="cl-btn" aria-expanded="false">${label}</button>
    <div class="cl-body"><p data-en='${en}'>${ja}</p>${EXTRA[id] || ''}</div></li>`).join('');

  // ---- 言語：data-en を持つ要素だけ入れ替える ----
  const setText = (el, ja, en) => { el.dataset.ja = ja; el.dataset.en = en; el.innerHTML = document.documentElement.lang === 'en' ? en : ja; };
  $$('[data-en]').forEach((el) => { el.dataset.ja = el.innerHTML; });
  const langs = $$('.lang button');
  langs.forEach((b) => b.addEventListener('click', () => {
    document.documentElement.lang = b.dataset.lang; press(langs, b);
    $$('[data-en]').forEach((el) => { el.innerHTML = b.dataset.lang === 'en' ? el.dataset.en : el.dataset.ja; });
  }));

  // ---- Mark の一覧：カーソルで開く。タップとキーボードでも開く ----
  const mk = $('#bar-mark'), mb = $('button', mk); let timer;
  const open = (v) => { clearTimeout(timer); mk.classList.toggle('is-open', v); mb.setAttribute('aria-expanded', String(v)); };
  let byMouse = false;
  mk.addEventListener('pointerenter', (e) => { byMouse = e.pointerType === 'mouse'; if (byMouse) open(true); });
  mk.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { byMouse = false; timer = setTimeout(() => open(false), 180); } });
  mb.addEventListener('click', () => open(byMouse || !mk.classList.contains('is-open')));
  $$('a', mk).forEach((a) => a.addEventListener('click', () => open(false)));
  const ideas = $$('.flyout-ideas button');   // 構想のライン：選んだ印だけ付ける
  ideas.forEach((b) => b.addEventListener('click', () => press(ideas, b)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mk.classList.contains('is-open')) { open(false); mb.focus(); } });
  addEventListener('pointerdown', (e) => { if (!mk.contains(e.target)) open(false); });

  // ---- トップ：光と本体は scenes.js が描く。ここでは文字の位置と、ヘッダーの白黒だけを合わせる ----
  const top = $('#hero'), word = $('.top-word'), bar = $('#bar'); let heroP = reduced ? 1 : 0, dark = null, heldAt = 0, litAt = 0;
  const night = (on) => { if (on !== dark) { dark = on; bar.classList.toggle('on-black', on); $('meta[name="theme-color"]')?.setAttribute('content', on ? '#000000' : '#f5f5f7'); } };
  const LIT = 2.256 / 3.6;   // トップの長さ 360svh のうち、光が明けるまでの分。残りは明けた画面のまま止まる
  const onHero = (p) => { heroP = p; if (S) S.hero.p = clamp01(p / LIT); bar.classList.toggle('is-clear', p < 1); if (p >= 1) night(false); };
  const drawHero = ({ p, word: w }) => {
    litAt = p > 0.97 ? litAt || performance.now() : 0;
    word.style.setProperty('--s', w.s); word.style.setProperty('--ty', `calc(-50% - ${w.y * 100}svh)`); word.style.setProperty('--m', clamp01((p - 0.86) / 0.11));
    top.style.setProperty('--cue', clamp01(1 - p / 0.05)); if (heroP < 1) night(p < 0.56);   // 画面の上まで光が届いたら、ヘッダーの文字を黒に
  };
  // 勢いよくスクロールしても、明けた画面を一度見せてから次へ進める（ホイール・トラックパッド）。
  // 光が明けきって 0.9 秒たつか、止めてから 2.5 秒たったら通す
  const holdTop = (target, delta) => {
    const end = top.offsetTop + top.offsetHeight - innerHeight, now = performance.now();
    if (!S || reduced || delta <= 0 || target > end + 1) return delta;
    if (target + delta < end) { heldAt = 0; return delta; }
    heldAt ||= now;
    return (litAt && now - litAt > 900) || now - heldAt > 2500 ? delta : Math.max(0, end - target);
  };
  let revealP = reduced ? 1 : 0;
  const drawReveal = (p) => {
    revealP = p; if (S) S.reveal.p = p;
    const el = $('#reveal'); el.style.setProperty('--k', clamp01((p - 0.3) / 0.22)); el.style.setProperty('--c', clamp01((p - 0.72) / 0.14));
  };
  drawReveal(revealP);
  if (!reduced) ScrollTrigger.create({ trigger: '#reveal', start: 'top 26px', end: () => `+=${innerHeight * 0.85}`, toggleClass: { targets: '#bar', className: 'on-black' } });
  if (!reduced) ScrollTrigger.create({ trigger: '#reveal', start: 'top top', end: 'bottom bottom', onUpdate: (st) => drawReveal(st.progress), onRefresh: (st) => drawReveal(st.progress) });
  if (!reduced) ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom bottom', onUpdate: (st) => onHero(st.progress), onRefresh: (st) => onHero(st.progress) });
  else night(false);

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
    press(parts, null); setText(note, ...NOTE0); S?.closer.go(id);
  };
  items.forEach((li) => $('.cl-btn', li).addEventListener('click', () => select(li.dataset.id)));
  const color = { body: 'black', dial: 'black' };
  $$('.sw').forEach((row) => $$('button', row).forEach((b) => b.addEventListener('click', () => {
    if (color[row.dataset.k] === b.dataset.c) return;
    color[row.dataset.k] = b.dataset.c; press($$('button', row), b); $('span', row).textContent = COLOR[b.dataset.c]; S?.closer.colors(color.body, color.dial);
  })));
  segs.forEach((b) => b.addEventListener('click', () => { press(segs, b); S?.closer.axis(b.dataset.ax); }));
  parts.forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true', n = PART_NOTE[b.dataset.p];
    press(parts, on ? b : null); S?.closer.part(on ? b.dataset.p : null); setText(note, ...(on ? [n[2], n[3]] : NOTE0));
  }));
  select('colors');

  loadScenes().then((m) => m.initScenes({ reduced })).then((s) => { S = s; window.__proto = s; s.hero.onDraw = drawHero; onHero(heroP); drawReveal(revealP); top.classList.add('is-ready');
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('size')) import('./tune.js').then((m) => m.tuneWord(word, top)); })
    .catch((e) => { console.error('[PLANETES] 3D failed', e); top.classList.add('is-flat'); night(false); ScrollTrigger.refresh(); });   // 3D が使えないときは、明るい画面に文字だけを出す
  return { holdTop };
}
