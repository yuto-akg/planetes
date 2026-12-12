// 簡易版の場面：トップ、ハイライト 4 枚、Take a closer look
import { createKit, dragSpin, clamp, smooth, damp, angDamp, lerp } from './kit.js';

const TAU = Math.PI * 2, FRONT = 19 * Math.PI / 180;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));

export async function initScenes({ reduced }) {
  const kit = await createKit();
  const $ = (s) => document.querySelector(s);

  // ---- トップ：斜めに浮いて回る。スクロールで後ろから文字が広がる ----
  const hero = { p: 0 };
  kit.addView({
    canvas: $('#gl-hero'),
    init(v) {
      v.u = kit.makeUnit(); v.tilt = new kit.THREE.Group(); v.tilt.add(v.u.root); v.group.add(v.tilt);
      v.sh = kit.makeShadow(0.15); v.sh.position.y = -0.062; v.sh.material.opacity = 0.3; v.group.add(v.sh);
    },
    update(v, t) {
      const p = smooth(0, 0.8, hero.p), a = reduced ? 0.6 : t * 0.55;
      v.tilt.rotation.set(0.1, 0, lerp(-0.2, -0.12, p)); v.tilt.position.y = reduced ? 0 : Math.sin(t * 0.9) * 0.0015;
      v.u.root.rotation.y = a; v.u.setHeading(-a + Math.sin(t * 0.5) * 0.5);
      v.look(0, lerp(0.5, 0.42, p), lerp(0.3, 0.37, p), { y: lerp(0.01, -0.07, p), minAspect: 1.05 });
    },
  });

  // ---- ハイライト ----
  const hl = [];
  // 1. 本体：横から上へのぞき込み、針が止まる。最後に速く回って黒と白が入れ替わる
  hl.push(kit.addView({
    canvas: $('#gl-hl-body'),
    init(v) { v.u = kit.makeUnit(); v.group.add(v.u.root); v.sh = kit.makeShadow(); v.sh.position.y = -0.0217; v.group.add(v.sh); v.dur = 16; },
    update(v, t) {
      const L = 8, lap = Math.floor(t / L), q = reduced ? 3.4 : t % L;
      const up = smooth(0.8, 3, q) * (1 - smooth(4.6, 6.6, q)), spin = smooth(6.9, 7.9, q);
      const c = (lap % 2 === 1) !== (spin > 0.5) ? 'white' : 'black';
      if (v.u.body !== c) v.u.setColors(c, 'black');
      const yaw = -0.5 + smooth(0, 6.6, q) * TAU + spin * TAU * 2;
      v.u.root.rotation.y = yaw;
      // 針：開いたときに揺れながら目的地を見つけて止まる。次の周の頭へ自然に戻る
      const u = clamp((q - 1.4) / 2.6), seek = 2.2 * Math.exp(-4 * u) * Math.cos(u * 11) * (1 - u);
      v.u.setHeading(-yaw + (q < 6.9 ? seek : 2.2 * spin));
      v.look(0, lerp(0.16, 1.12, up), lerp(0.26, 0.235, up), { y: 0.03 });
    },
  }));
  // 2. アプリ：画面が動いている様子
  hl.push(kit.addView({
    canvas: $('#gl-hl-app'),
    init(v) { v.ph = kit.makePhone(); v.group.add(v.ph.root); v.dur = 8; },
    update(v, t) {
      v.ph.draw(reduced ? 0.6 : Math.sin(t * 0.7) * 1.1 + Math.sin(t * 1.7) * 0.18, '目的地まで 1.2 km');
      v.ph.root.rotation.set(-0.06, 0.42 * Math.cos(t * 0.5), 0.05); v.look(0, 0.05, 0.36, { minAspect: 0.9 });
    },
  }));
  // 3. 連動：スマホと本体を一緒に回しても、針は同じ方向を指しつづける
  hl.push(kit.addView({
    canvas: $('#gl-hl-link'),
    init(v) {
      v.u = kit.makeUnit(); v.ph = kit.makePhone(); v.flat = new kit.THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root);
      v.u.root.position.x = 0.052; v.flat.position.set(-0.056, -0.012, 0); v.group.add(v.u.root, v.flat);
      v.sh = kit.makeShadow(); v.sh.position.set(0.052, -0.0217, 0); v.group.add(v.sh); v.dur = 8;
    },
    update(v, t) {
      const a = reduced ? 0.35 : Math.sin(t * 0.8) * 0.75;
      v.u.root.rotation.y = a; v.flat.rotation.y = a; v.u.setHeading(-a); v.ph.draw(a, '目的地の方角');
      v.look(0, 0.82, 0.46, { y: 0.05, minAspect: 1.35 });
    },
  }));
  // 4. 中身：最初からバラバラ。勢いよく集まり、最後はゆっくり（iPhone 17 Pro の分解の見せ方）
  hl.push(kit.addView({
    canvas: $('#gl-hl-inside'),
    init(v) { v.u = kit.makeUnit({ full: true }); v.ax = new kit.THREE.Group(); v.ax.rotation.z = -Math.PI / 2; v.ax.add(v.u.root); v.group.add(v.ax); v.dur = 8; },
    update(v, t) {
      const q = reduced ? 1.2 : t % 8, a = q < 5.2 ? lerp(1, 0.2, outExpo(q / 5.2)) : lerp(0.2, 1, smooth(5.2, 7.9, q));
      v.u.setExplode(a); v.u.root.rotation.y = 0.5; v.u.setHeading(0.8);
      v.look(0.75 - 0.12 * smooth(0, 5, q), 0.3, 0.41, { y: 0.03, minAspect: 1.5 });
    },
  }));

  // ---- Take a closer look ----
  const spin = dragSpin($('#gl-closer'), { onStart: () => $('.closer').classList.add('is-touched') });
  const C = { state: 'colors', axis: 'v', part: null, flip: 0, pend: null };
  const ALL = ['Shell', 'Dial', 'SectorP', 'AtomLite', 'Lid', 'Servo', 'Battery', 'Base'];
  const AX = { v: 0, h: -Math.PI / 2, d: -Math.PI / 4 };
  // show: はっきり見せる部品（省略 = 全部）、ghost: それ以外の濃さ、dial: 文字盤だけの濃さ
  const S = {
    colors: { az: 0, el: FRONT, dist: 0.27 },
    modular: { az: 0.35, el: 0.22, dist: 0.56, ex: 1 },
    dial: { az: 0.25, el: 1.02, dist: 0.215, target: [0, 0.015, 0] },
    gears: { az: 0.5, el: 0.8, dist: 0.205, target: [0.004, 0.008, 0], show: ['SectorP'], ghost: 0.12, dial: 0.28 },
    servo: { az: 0.95, el: 0.5, dist: 0.17, target: [0.018, 0, 0], show: ['Servo', 'SectorP'], ghost: 0.07 },
    brain: { az: -0.6, el: 0.75, dist: 0.2, target: [-0.015, 0.008, 0], show: ['AtomLite', 'Lid'], ghost: 0.07 },
    power: { az: -0.7, el: 0.35, dist: 0.19, target: [0, -0.01, 0], show: ['Battery'], ghost: 0.07 },
    app: { az: 0, el: 0.72, dist: 0.42, phone: 1 },
  };
  const mobile = () => innerWidth < 900;
  kit.addView({
    canvas: $('#gl-closer'),
    init(v) {
      v.u = kit.makeUnit({ full: true, own: true }); v.ax = new kit.THREE.Group(); v.ax.add(v.u.root); v.group.add(v.ax);
      v.sh = kit.makeShadow(); v.sh.position.y = -0.0217; v.group.add(v.sh);
      v.ph = kit.makePhone(); v.flat = new kit.THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root); v.flat.position.y = -0.012; v.group.add(v.flat);
      v.c = { az: 0, el: FRONT, dist: 0.27, tx: 0, ty: 0, tz: 0, x: mobile() ? 0 : 0.14, ex: 0, rot: 0, ph: 0, head: 0 };
      v.f = Object.fromEntries(ALL.map((k) => [k, 1]));
    },
    update(v, t, _, dt) {
      const s = S[C.state], c = v.c, k = reduced ? 60 : 4.2, tg = s.target || [0, 0, 0];
      spin.tick(dt);
      c.az = damp(c.az, s.az, k, dt); c.el = damp(c.el, s.el, k, dt); c.dist = damp(c.dist, s.dist, k, dt);
      c.tx = damp(c.tx, tg[0], k, dt); c.ty = damp(c.ty, tg[1], k, dt); c.tz = damp(c.tz, tg[2], k, dt);
      c.x = damp(c.x, mobile() ? 0 : C.state === 'modular' ? 0.165 : 0.14, k, dt);
      c.ex = damp(c.ex, s.ex || 0, reduced ? 60 : 3, dt); c.rot = damp(c.rot, s.ex ? AX[C.axis] : 0, k, dt); c.ph = damp(c.ph, s.phone || 0, k, dt);
      // 色の入れ替え：速く 1 回転し、真ん中で色を変える
      let flip = 0;
      if (C.pend) {
        C.flip += dt / (reduced ? 0.01 : 0.75); flip = smooth(0, 1, C.flip) * TAU;
        if (C.flip > 0.5 && (v.u.body !== C.pend[0] || v.u.dial !== C.pend[1])) v.u.setColors(...C.pend);
        if (C.flip >= 1) { C.pend = null; C.flip = 0; flip = 0; }
      }
      const link = reduced ? 0.3 : Math.sin(t * 0.8) * 0.6, yaw = spin.yaw + flip + link * c.ph;
      v.ax.rotation.z = c.rot; v.u.root.rotation.y = yaw; v.u.setExplode(c.ex);
      // 針：歯車と文字盤では探すように動き、連動では同じ方向を保つ
      const want = C.state === 'app' ? -link : C.state === 'gears' || C.state === 'servo' ? Math.sin(t * 0.9) * 2.4
        : C.state === 'dial' ? Math.sin(t * 0.6) * 1.1 + Math.sin(t * 1.3) * 0.4 : 0;
      c.head = angDamp(c.head, reduced ? 0 : want, 8, dt); v.u.setHeading(c.head);
      for (const n of ALL) {
        let on = s.show && !s.show.includes(n) ? s.ghost : 1;
        if (s.dial && n === 'Dial') on = s.dial;
        if (C.state === 'modular' && C.part && C.part !== n) on = 0.08;
        v.f[n] = damp(v.f[n], on, 7, dt); v.u.setFade(n, v.f[n]);
      }
      const el = clamp(c.el + spin.pitch, -1.35, 1.45);
      v.sh.material.opacity = (1 - clamp(c.ex * 4)) * smooth(-0.02, 0.15, el);
      v.ax.position.x = v.sh.position.x = 0.052 * c.ph;
      v.flat.visible = c.ph > 0.02; v.flat.position.x = lerp(-0.3, -0.056, c.ph); v.flat.rotation.y = yaw;
      if (v.flat.visible) v.ph.draw(link, '目的地の方角');
      const wide = C.state === 'modular' || C.state === 'app';
      v.look(c.az, el, c.dist, { target: [c.tx, c.ty, c.tz], x: c.x, y: 0.02, minAspect: mobile() ? (wide ? 1.25 : 1.05) : 1.2 });
    },
  });

  return {
    kit, hero, hl,
    closer: {
      go(state) { C.state = state; C.part = null; spin.home(); },
      colors(body, dial) { C.pend = [body, dial]; C.flip = 0; spin.home(); },
      axis(a) { C.axis = a; }, part(p) { C.part = p; },
    },
  };
}
