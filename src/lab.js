// 見せ方の実験室：構図と動きの案を並べて比べる。気に入ったものだけ Blender で本番を作る
import { createKit, dragSpin, smooth, lerp, clamp } from './kit.js';

const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const COL = [['black', 'black'], ['white', 'black'], ['black', 'white'], ['white', 'white']];
const $ = (s) => document.querySelector(s);

const kit = await createKit(), T = kit.THREE, spin = dragSpin($('#c'));
const G = (...c) => { const g = new T.Group(); if (c.length) g.add(...c); return g; };
const unit = (i = 0, o = {}) => kit.makeUnit({ body: COL[i % 4][0], dial: COL[i % 4][1], ...o });

// 分解（共通）：バラバラから勢いよく集まり、ゆっくり止まって、また開く
const explode = (rot, cam, wide = 0) => ({
  init(v) { v.u = unit(0, { full: true }); v.ax = G(v.u.root); v.ax.rotation.z = rot; v.group.add(v.ax); },
  update(v, t) {
    const q = t % 8.5, a = q < 5.2 ? lerp(1, 0.16, outExpo(q / 5.2)) : lerp(0.16, 1, smooth(5.2, 8.2, q));
    v.u.setExplode(a, wide); v.u.root.rotation.y = (wide ? -1.75 : 0.5) + spin.yaw; v.u.setHeading(0.8);
    v.look(cam.az - 0.14 * smooth(0, 5, q), clamp(cam.el + spin.pitch, -1.4, 1.4), cam.dist * lerp(0.68, 1, a), { minAspect: cam.asp });
  },
});

const IDEAS = {
  'explode-v': ['分解：縦', '組み立てる順番がいちばん分かりやすい。', explode(0, { az: 0.4, el: 0.2, dist: 0.56, asp: 1 })],
  'explode-h': ['分解：横', 'iPhone 17 Pro の並べ方。画面を横いっぱいに使える。', explode(-Math.PI / 2, { az: 0.82, el: 0.28, dist: 0.44, asp: 1.75 }, 1)],
  'explode-d': ['分解：斜め', '動きがあって、いちばん勢いが出る。', explode(-Math.PI / 4, { az: 0.5, el: 0.2, dist: 0.5, asp: 1.2 })],
  lean: ['角で立つ', 'いちばん細い角、1 点だけで立つ。回さず、倒れそうで倒れない揺れだけ。', {
    init(v) { v.b = kit.makeBalanced(unit(0)); v.group.add(v.b.root); },
    update(v, t) { v.b.sway(t); v.b.root.rotation.y = spin.yaw; v.look(0, clamp(0.16 + spin.pitch, 0.02, 1.4), 0.3, { target: [0, 0.042, 0] }); },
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
  fan: ['斜めに重ねる', '立てて並べた 3 台が、うしろの 1 台に順番に寄りかかる。宙に浮かせず、机の上で起きる動きにした。', {
    init(v) {
      const ED = 0.0377, BT = 0.0215; v.us = [0, 1, 2, 3].map((i) => unit(i)); v.s = v.us.map((_, i) => { const s = kit.makeShadow(0.12); v.group.add(s); return s; });
      v.us[0].root.position.y = BT; v.group.add(v.us[0].root); v.s[0].position.set(0, 0.0001, 0);
      // 傾けたときの支点（底のふち）を床に置く。50°でうしろの角に当たって止まる
      v.p = v.us.slice(1).map((u, i) => { const g = G(u.root); u.root.position.set(0, BT, -ED); g.position.z = ED + 0.0361 + i * 0.0562; v.group.add(g); return g; });
    },
    update(v, t) {
      const q = t % 9, A = 50 * Math.PI / 180, B = Math.PI / 2;
      v.p.forEach((g, i) => {
        const x = clamp((q - 1 - i * 0.28) / 0.5), hit = q - 1.5 - i * 0.28, bounce = hit > 0 ? Math.abs(Math.sin(hit * 13)) * 0.035 * Math.exp(-hit * 7) : 0, back = smooth(7.2, 8.6, q);
        g.rotation.x = lerp(B - (B - A) * x * x + bounce, B, back); v.us[i + 1].setHeading(0.5 - 0.3 * x);
        v.s[i + 1].position.set(0, 0.0002 + i * 1e-5, g.position.z - 0.01 - 0.02 * x);
      });
      v.us[0].setHeading(0.5); v.look(0.62 + spin.yaw, clamp(0.5 + spin.pitch, 0.05, 1.4), 0.46, { target: [0, 0.02, 0.07], minAspect: 1.2 });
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
  phone: ['スマホと並べる', 'スマホは寝かせぎみに。画面はアプリの実際の見た目。', {
    init(v) {
      v.u = unit(1); v.ph = kit.makePhone(); v.pp = G(v.ph.root); v.g = G(v.u.root, v.pp); v.group.add(v.g); v.h = 0; v.pp.rotation.order = 'YXZ';
      v.u.root.position.set(0.052, 0, 0.022); v.pp.position.set(-0.042, 0.022, -0.012);
      v.s1 = kit.makeShadow(); v.s1.position.set(0.052, -0.0217, 0.022); v.s2 = kit.makeShadow(0.19); v.s2.scale.x = 0.6; v.s2.position.set(-0.042, -0.0218, -0.012); v.g.add(v.s1, v.s2);
    },
    update(v, t, dt) { const h = Math.sin(t * 0.7) * 1.1; v.h += (h - v.h) * Math.min(1, dt * 9); v.pp.rotation.set(-0.98, 0.2, 0); v.ph.draw(h); v.u.root.rotation.y = 0.2; v.u.setHeading(-v.h); v.look(spin.yaw - 0.1, clamp(0.5 + spin.pitch, -1.4, 1.4), 0.4, { minAspect: 1.15 }); },
  }],
};

const cv = $('#c');
let cur = null;
const made = {};   // 一度作った案は使い回す
const view = kit.addView({ canvas: cv, update(v, t, dt) { spin.tick(dt); cur?.idea.update(cur.state, t, dt); } });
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
