// Mark の一覧：Mark 1 に合わせると右に種類が並び、横の赤い針がコンパスのように動く。
// 迷っている間はゆっくり回って探し、種類に合わせるとその方向を指す
export function initMarks(root, { reduced }) {
  const $$ = (s) => [...root.querySelectorAll(s)], li = root.querySelector('.mk-one'), head = li.querySelector('.mk-head'), btn = head.querySelector('.mk-item'), tog = head.querySelector('.mk-toggle'), sub = li.querySelector('.mk-sub'), needle = li.querySelector('.mk-needle');
  const left = $$('.mk-item'), kinds = $$('.mk-kind'), wide = matchMedia('(min-width: 761px)');
  let opened = false, over = null, picked = null, onHead = false, target = null, seek = false, seekUntil = 0, timer = 0, raf = 0, last = 0, a = 0, v = 0, t = 0;

  // 合わせたものは濃いまま、ほかを薄くする。マウスが「Mark 1」にある間（onHead）は、右の種類も薄くする
  const shade = (list, on) => { list.forEach((e) => e.classList.toggle('is-dim', !!on && e !== on)); };
  const paint = () => { shade(kinds, kinds.includes(over) ? over : picked || (onHead ? btn : null)); shade(left, left.includes(over) ? over : opened ? btn : null); };

  const angleTo = (x, y) => { const r = needle.getBoundingClientRect(); return Math.atan2(y - r.top - r.height / 2, x - r.left - r.width / 2); };
  const aim = () => {   // 指す先。種類の文字の、左寄りの中央
    if (!target) return 0;
    if (target.x !== undefined) return angleTo(target.x, target.y);
    const r = target.getBoundingClientRect(); return angleTo(r.left + Math.min(44, r.width / 2), r.top + r.height / 2);
  };
  const frame = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now; t += dt;
    if (seek && seekUntil && now > seekUntil) { seek = false; target = picked || kinds[0]; }
    if (seek && !reduced) v += (2.6 + 1.9 * Math.sin(t * 2.3) - v) * Math.min(1, dt * 5);   // 速くなったり遅くなったりしながら一方向に回る
    else { const d = aim() - a; v += (Math.atan2(Math.sin(d), Math.cos(d)) * 95 - v * 11) * dt; if (reduced) { a += Math.atan2(Math.sin(d), Math.cos(d)); v = 0; } }   // 少し行き過ぎて戻る、針の動き
    a += v * dt; needle.style.transform = `rotate(${a}rad)`;
    raf = opened || Math.abs(v) > 0.01 || Math.abs(Math.sin(aim() - a)) > 0.01 ? requestAnimationFrame(frame) : 0;
  };
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const look = (to) => { target = to; seek = false; run(); };
  const search = (ms = 0) => { seek = true; seekUntil = ms && performance.now() + ms; t = 0; run(); };

  const open = (on) => {
    clearTimeout(timer); if (on === opened) return;
    opened = on; li.classList.toggle('is-open', on); tog.setAttribute('aria-expanded', String(on)); sub.inert = !on;
    if (!on) { picked = null; onHead = false; kinds.forEach((k) => k.matches('button') && k.setAttribute('aria-pressed', 'false')); look(null); }
    paint();
  };
  const hover = (el) => { over = el; paint(); };
  const mouse = (f) => (e) => { if (e.pointerType === 'mouse') f(e); };

  left.forEach((el) => {
    const zone = el === btn ? head : el;
    zone.addEventListener('pointerenter', mouse(() => {
      clearTimeout(timer); onHead = el === btn; hover(el);
      if (el === btn) { open(true); search(); } else if (opened) timer = setTimeout(() => open(false), 260);   // 斜めに右へ動く途中で閉じないように少し待つ
    }));
    zone.addEventListener('pointerleave', mouse(() => hover(null)));
  });
  head.addEventListener('pointerleave', mouse((e) => look({ x: e.clientX, y: e.clientY })));
  sub.addEventListener('pointerenter', mouse(() => { clearTimeout(timer); onHead = false; paint(); }));
  root.addEventListener('pointermove', mouse((e) => { if (opened && over !== btn && !kinds.includes(over)) look({ x: e.clientX, y: e.clientY }); }));   // 種類の間ではカーソルを追う
  kinds.forEach((k) => {
    k.addEventListener('pointerenter', mouse(() => { clearTimeout(timer); hover(k); look(k); }));
    k.addEventListener('pointerleave', mouse(() => { hover(null); if (picked) look(picked); }));
    k.addEventListener('focus', () => { if (k.matches(':focus-visible')) { hover(k); look(k); } });
    k.addEventListener('blur', () => { if (over === k) hover(null); });
    if (k.matches('button')) k.addEventListener('click', () => { picked = k; kinds.forEach((x) => x.matches('button') && x.setAttribute('aria-pressed', String(x === k))); look(k); paint(); });   // 構想のラインは枠だけ。どこにも移動しない
  });
  // 指：一度目のタップで種類を開き、開いているときの「Mark 1」はページの一番上へ。マウス：クリックですぐ一番上へ。針のボタンは開け閉め
  let touch = false; head.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
  head.addEventListener('click', (e) => {
    const onNeedle = tog.contains(e.target), key = !e.detail;
    if (!onNeedle && (opened || key || !touch)) return;
    e.preventDefault(); e.stopPropagation();
    const on = !opened || (!key && !touch); open(on); if (on && (key || touch)) search(1500);
  }, true);
  wide.addEventListener('change', () => open(false));
  sub.inert = true;
  return { close: () => { over = null; open(false); paint(); } };
}
