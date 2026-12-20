// Mark の一覧：左が完成、右が構想。赤い針は、合わせた名前のほうを指す。
// 開いたすぐは、ゆっくり回って探す。名前の間ではカーソルを追う
export function initMarks(root, { reduced }) {
  const items = [...root.querySelectorAll('.mk-item, .mk-kind, .mk-soon')], needle = root.querySelector('.mk-needle');
  let on = false, target = null, seekUntil = 0, raf = 0, last = 0, a = 0, v = 0, t = 0;
  const shade = (el) => items.forEach((e) => e.classList.toggle('is-dim', !!el && e !== el));
  const aim = () => {
    if (!target) return 0;
    const n = needle.getBoundingClientRect(), cx = n.left + n.width / 2, cy = n.top + n.height / 2;
    if (target.x !== undefined) return Math.atan2(target.y - cy, target.x - cx);
    const r = target.getBoundingClientRect(); return Math.atan2(r.top + r.height / 2 - cy, (r.left > cx ? r.left : r.left + Math.min(44, r.width / 2)) - cx);
  };
  const frame = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016); last = now; t += dt;
    if (now < seekUntil && !reduced) v += (2.6 + 1.9 * Math.sin(t * 2.3) - v) * Math.min(1, dt * 5);   // 速くなったり遅くなったりしながら一方向に回る
    else { const d = Math.atan2(Math.sin(aim() - a), Math.cos(aim() - a)); if (reduced) { a += d; v = 0; } else v += (d * 95 - v * 11) * dt; }   // 少し行き過ぎて戻る、針の動き
    a += v * dt; needle.style.transform = `rotate(${a}rad)`;
    raf = on || Math.abs(v) > 0.01 ? requestAnimationFrame(frame) : 0;
  };
  const look = (to) => { target = to; seekUntil = 0; };
  items.forEach((el) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { shade(el); look(el); } });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') shade(null); });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { shade(el); look(el); } });
    el.addEventListener('blur', () => shade(null));
  });
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.target.closest('.mk-item, .mk-kind, .mk-soon')) look({ x: e.clientX, y: e.clientY }); });
  return {
    open: () => { if (on) return; on = true; t = 0; target = root.querySelector('.mk-vin'); seekUntil = performance.now() + 1500; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); },
    close: () => { on = false; shade(null); },
  };
}
