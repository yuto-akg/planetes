// 見せ方の実験室：構図と動きの案を並べて比べる。気に入ったものだけ Blender で本番を作る
import { createKit, dragSpin, smooth, lerp, clamp } from './kit.js';

const TAU = Math.PI * 2, outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const COL = [['black', 'black'], ['white', 'black'], ['black', 'white'], ['white', 'white']];
const $ = (s) => document.querySelector(s);

const kit = await createKit(), T = kit.THREE, spin = dragSpin($('#c'));
const G = (...c) => { const g = new T.Group(); if (c.length) g.add(...c); return g; };
const unit = (i = 0, o = {}) => kit.makeUnit({ body: COL[i % 4][0], dial: COL[i % 4][1], ...o });

// 分解（共通）：バラバラから勢いよく集まり、ゆっくり止まって、また開く
const explode = (rot, cam) => ({
  init(v) { v.u = unit(0, { full: true }); v.ax = G(v.u.root); v.ax.rotation.z = rot; v.group.add(v.ax); },
  update(v, t) {
    const q = t % 8.5, a = q < 5.2 ? lerp(1, 0.16, outExpo(q / 5.2)) : lerp(0.16, 1, smooth(5.2, 8.2, q));
    v.u.setExplode(a); v.u.root.rotation.y = 0.5 + spin.yaw; v.u.setHeading(0.8);
    v.look(cam.az - 0.14 * smooth(0, 5, q), clamp(cam.el + spin.pitch, -1.4, 1.4), cam.dist * lerp(0.68, 1, a), { minAspect: cam.asp });
  },
});

const IDEAS = {
  'explode-v': ['分解：縦', '組み立てる順番がいちばん分かりやすい。', explode(0, { az: 0.4, el: 0.2, dist: 0.56, asp: 1 })],
  'explode-h': ['分解：横', 'iPhone 17 Pro の並べ方。画面を横いっぱいに使える。', explode(-Math.PI / 2, { az: 0.72, el: 0.26, dist: 0.36, asp: 1.7 })],
  'explode-d': ['分解：斜め', '動きがあって、いちばん勢いが出る。', explode(-Math.PI / 4, { az: 0.5, el: 0.2, dist: 0.5, asp: 1.2 })],
  lean: ['角で立つ', '角だけで立って、こまのようにくるんと回る。', {
    init(v) { v.u = unit(0); v.a = G(v.u.root); v.b = G(v.a); v.group.add(v.b); v.sh = kit.makeShadow(0.09); v.sh.position.y = -0.052; v.group.add(v.sh); },
    update(v, t) {
      // ゆっくり → くるんと速く → ゆっくり
      const q = t % 5, y = Math.floor(t / 5) * (TAU * 2 + 0.9) + q * 0.18 + smooth(2.6, 4.4, q) * (TAU * 2);
      v.a.rotation.z = -0.86 + Math.sin(t * 1.3) * 0.025; v.b.rotation.y = y + spin.yaw; v.u.setHeading(t * 0.5);
      v.look(0, clamp(0.3 + spin.pitch, -1.4, 1.4), 0.31);
    },
  }],
  stones: ['ストーンアート', '石積みのように、あやういバランスで重なる。', {
    init(v) {
      v.us = [0, 1, 2].map((i) => unit(i)); const z = [0.05, -0.2, 0.62], x = [0, 0.004, -0.004], y = [-0.048, 0.003, 0.063];
      v.p = v.us.map((u, i) => { const g = G(u.root); g.position.set(x[i], y[i], 0); g.userData.z = z[i]; v.group.add(g); return g; });
      v.sh = kit.makeShadow(); v.sh.position.y = -0.0715; v.group.add(v.sh);
    },
    update(v, t) {
      v.p.forEach((g, i) => { g.rotation.z = g.userData.z + Math.sin(t * 0.9 + i) * 0.018 * i; g.rotation.y = 0; v.us[i].root.rotation.y = spin.yaw + t * [0.12, -0.2, 0.35][i]; v.us[i].setHeading(Math.sin(t * 0.6 + i) * 1.2); });
      v.look(0.3, clamp(0.22 + spin.pitch, -1.4, 1.4), 0.47);
    },
  }],
  ring: ['円に並べて回す', '8 台が輪になって回る。色違いが次々に通りすぎる。', {
    init(v) { v.us = Array.from({ length: 8 }, (_, i) => unit(i, { lite: true })); v.r = G(); v.us.forEach((u, i) => { const a = i / 8 * TAU, g = G(u.root); g.position.set(Math.sin(a) * 0.14, 0, Math.cos(a) * 0.14); g.rotation.y = a; g.rotation.order = 'YXZ'; g.rotation.x = 0.42; v.r.add(g); }); v.group.add(v.r); },
    update(v, t) { v.r.rotation.y = t * 0.28 + spin.yaw; v.us.forEach((u, i) => u.setHeading(Math.sin(t * 0.8 + i * 0.6) * 1.1)); v.look(0, clamp(0.4 + spin.pitch, -1.4, 1.5), 0.66, { minAspect: 1.15 }); },
  }],
  wheel: ['観覧車', '文字盤をこちらに向けたまま、縦の輪で回る。', {
    init(v) { v.us = Array.from({ length: 8 }, (_, i) => unit(i, { lite: true })); v.p = v.us.map((u) => { const g = G(u.root); g.rotation.x = Math.PI / 2 - 0.25; v.group.add(g); return g; }); },
    update(v, t) {
      v.p.forEach((g, i) => { const a = i / 8 * TAU + t * 0.25 + spin.yaw; g.position.set(Math.sin(a) * 0.13, Math.cos(a) * 0.13, 0); v.us[i].setHeading(-a); });
      v.look(0.35, clamp(0.12 + spin.pitch, -1.4, 1.4), 0.8);
    },
  }],
  fan: ['斜めに重ねる', '4 色を少しずつずらして重ねる。Apple の色見本の見せ方。', {
    init(v) { v.us = [0, 1, 2, 3].map((i) => unit(i)); v.p = v.us.map((u) => { const g = G(u.root); v.group.add(g); return g; }); },
    update(v, t) {
      // 閉じた状態から扇のように開き、また閉じる
      const q = t % 8, o = outExpo(clamp(q / 2.6)) * (1 - smooth(6.2, 7.8, q));
      v.p.forEach((g, i) => { const k = i - 1.5; g.position.set(k * 0.063 * o, k * 0.016 * o, -k * 0.045 * o); g.rotation.set(0.95, 0, -0.32 - k * 0.1 * o); g.scale.setScalar(i === 0 || o > 0.02 ? 1 : 0.001); v.us[i].root.rotation.y = spin.yaw + o * 0.4; v.us[i].setHeading(-0.4 + Math.sin(t * 0.7) * 0.4); });
      v.look(-0.25, clamp(0.12 + spin.pitch, -1.4, 1.4), 0.52, { minAspect: 1.3 });
    },
  }],
  pair: ['表と裏', '2 台を重ねて、文字盤と裏側を同時に見せる。', {
    init(v) { v.a = unit(0); v.b = unit(1); v.pa = G(v.a.root); v.pb = G(v.b.root); v.group.add(v.pa, v.pb); v.pb.position.set(0.045, 0.012, -0.055); v.pa.position.set(-0.035, -0.008, 0.02); },
    update(v, t) {
      const s = Math.sin(t * 0.5) * 0.12;
      v.pa.rotation.set(1.12, 0, 0.3 + s); v.pb.rotation.set(-1.25, 0, -0.3 - s); v.a.root.rotation.y = spin.yaw; v.b.root.rotation.y = -spin.yaw; v.a.setHeading(Math.sin(t * 0.8) * 1.2);
      v.look(0.15, clamp(0.08 + spin.pitch, -1.4, 1.4), 0.4, { minAspect: 1.15 });
    },
  }],
  phone: ['スマホと並べる', 'スマホを立てて、手前に Mark 1 を置く。', {
    init(v) { v.u = unit(1); v.ph = kit.makePhone(); v.pp = G(v.ph.root); v.group.add(v.u.root, v.pp); v.u.root.position.set(0.04, -0.03, 0.035); v.pp.position.set(-0.035, 0.018, -0.03); v.sh = kit.makeShadow(0.15); v.sh.position.set(0.02, -0.0517, 0.02); v.group.add(v.sh); },
    update(v, t) { const h = Math.sin(t * 0.7) * 1.2; v.pp.rotation.y = 0.28 + spin.yaw; v.u.root.rotation.y = -0.3 + spin.yaw; v.ph.draw(h, '目的地まで 1.2 km'); v.u.setHeading(0.3 - h); v.look(0, clamp(0.3 + spin.pitch, -1.4, 1.4), 0.43); },
  }],
};

const cv = $('#c');
let cur = null;
const made = {};   // 一度作った案は使い回す
const view = kit.addView({ canvas: cv, update(v, t, dt) { spin.tick(dt); cur?.idea.update(cur.state, t); } });
function show(id) {
  if (!IDEAS[id]) id = 'explode-v';
  if (cur) cur.state.group.visible = false;
  if (!made[id]) { const st = { group: G(), look: (...a) => view.look(...a) }; view.group.add(st.group); IDEAS[id][2].init(st); made[id] = { idea: IDEAS[id][2], state: st }; }
  cur = made[id]; cur.state.group.visible = true; view.t = 0; spin.yaw = spin.pitch = spin.vy = 0;
  $('#name').textContent = IDEAS[id][0]; $('#desc').textContent = IDEAS[id][1];
  document.querySelectorAll('#list button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  history.replaceState(null, '', '#' + id);
}
$('#list').innerHTML = Object.entries(IDEAS).map(([id, [n]]) => `<button type="button" data-id="${id}">${n}</button>`).join('');
$('#list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.id); });
show(location.hash.slice(1));
window.__lab = { show, view, kit };
