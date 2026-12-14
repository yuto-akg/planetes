// 簡易版の場面：トップ、ハイライト 4 枚、Take a closer look
import { blackout, makeLamps } from './blackout.js';
import { makeWord, makeStage, TW, TEXT_W } from './opening-stage.js';
import { createKit, dragSpin, clamp, smooth, damp, angDamp, lerp } from './kit.js';

const TAU = Math.PI * 2, FRONT = 19 * Math.PI / 180;
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));

export async function initScenes({ reduced }) {
  const [kit, word] = await Promise.all([createKit(), makeWord()]), { light, lamp } = makeLamps(kit);
  const $ = (s) => document.querySelector(s);

  // ---- トップ：真っ暗な中で、本体の後ろから光が広がり、輪郭と文字が現れる ----
  const hero = { p: reduced ? 1 : 0, P: null, onDraw: null };
  const { uni, set, back, front } = makeStage(word), wordEl = $('.top-word'), pin = $('.top-pin');
  // 最後の構え：本体・文字・Mark 1 を縦に積み、どの画面の形でも重ならないようにする（画面が変わったときだけ計算）
  const V3 = kit.THREE.Vector3, tmp = new V3(), endTilt = new kit.THREE.Euler(0.1, 0, -0.12), fit = { key: '', d: 0.265, y: -0.1, word: -0.25 };
  function fitHero(v) {
    const W = pin.clientWidth, H = pin.clientHeight, tw = wordEl.offsetWidth, key = `${W},${H},${tw}`; if (key === fit.key) return; fit.key = key;
    const span = (d) => {   // 本体が 1 回転するあいだの、画面上の上端と下端（高さ = 1、中央 = 0）
      v.look(0, 0.42, d, { minAspect: 1.05 }); v.camera.updateMatrixWorld(); v.camera.updateProjectionMatrix(); let lo = 9, hi = -9;
      for (let i = 0; i < 24; i++) for (const y of v.ys) { tmp.set(Math.cos(i / 24 * TAU) * v.r, y, Math.sin(i / 24 * TAU) * v.r).applyEuler(endTilt).project(v.camera); lo = Math.min(lo, tmp.y / 2); hi = Math.max(hi, tmp.y / 2); }
      return [lo, hi];
    };
    const cap = word.cap * tw / H, half = wordEl.offsetHeight / 2 / H, mark = (18 + wordEl.lastElementChild.offsetHeight) / H, gap = Math.min(0.045, 24 / H + 0.01), room = 1 - 56 / H - 28 / H;
    const rest = gap + cap / 2 + half + mark; let d = 0.265, [lo, hi] = span(d);
    for (let i = 0; i < 4 && hi - lo > room - rest; i++) { d *= (hi - lo) / (room - rest); [lo, hi] = span(d); }
    const top = 0.5 - 56 / H - (room - rest - (hi - lo)) / 2;
    fit.d = d; fit.y = hi - top; fit.word = top - (hi - lo) - gap - cap / 2;
  }
  const heroView = kit.addView({
    canvas: $('#gl-hero'),
    init(v) {
      v.u = kit.makeUnit(); v.tilt = new kit.THREE.Group(); v.tilt.add(v.u.root); v.group.add(back, front, v.tilt);
      v.needle = v.u.movers.Dial.children[0].children.at(-1);
      v.u.root.updateMatrixWorld(true); v.r = 0; v.ys = [9, -9];   // 本体の太さと高さ
      v.u.root.traverse((o) => { const q = o.geometry?.attributes.position; if (q) for (let i = 0; i < q.count; i++) { tmp.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld); v.r = Math.max(v.r, Math.hypot(tmp.x, tmp.z)); v.ys[0] = Math.min(v.ys[0], tmp.y); v.ys[1] = Math.max(v.ys[1], tmp.y); } });
    },
    update(v, t, dt) {
      const to = hero.p; fitHero(v);
      hero.P = hero.P === null || reduced ? to : damp(hero.P, to, 4.2, dt); if (Math.abs(hero.P - to) < 0.001) hero.P = to;
      const p = hero.P, w = v.canvas.width, h = v.canvas.height, asp = w / h, e = smooth(0, 0.8, p), b = blackout(p, t, clamp(asp / 1.6, 0.45, 1.1), fit.word);
      const fade = smooth(0.95, 1, p); back.visible = fade < 1; front.visible = b.u.uVeil > 0;
      set({ ...b.u, uRes: [w, h], uT: t % 100, uInk: 1, uFade: fade, uWord: [0, b.word.y, wordEl.offsetWidth / pin.clientHeight * TW / TEXT_W * b.word.s, 0] });
      light(b.light); lamp(...b.back); v.needle.material.emissiveIntensity = 0.12 * b.light;
      const a = reduced ? 0.6 : t * 0.55;
      v.tilt.rotation.set(0.1, 0, lerp(-0.2, -0.12, e)); v.tilt.position.y = reduced ? 0 : Math.sin(t * 0.9) * 0.0015;
      v.u.root.rotation.y = a; v.u.setHeading(-a + (reduced ? 0 : Math.sin(t * 0.5) * 0.5));
      v.look(0, lerp(0.5, 0.42, e), lerp(0.28, fit.d, e), { y: lerp(0.01, fit.y, e), minAspect: 1.05 });
      hero.onDraw?.({ p, word: b.word });
    },
  });
  heroView.after = () => { light(1); lamp(0, 0, 0.2, 0); };   // ほかの場面は、いつもの照明に戻す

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
      const w = reduced ? 0 : 1;
      v.ph.draw(reduced ? 0.6 : Math.sin(t * 0.7) * 1.1 + Math.sin(t * 1.7) * 0.18, [Math.sin(t * 0.9) * 7 * w, (4 + Math.cos(t * 0.6) * 5) * w]);
      v.ph.root.rotation.set(-0.06, 0.42 * Math.cos(t * 0.5), 0.05); v.look(0, 0.05, 0.36, { x: 0.06 * clamp(v.camera.aspect - 1), minAspect: 0.9 });
    },
  }));
  // 3. 連動：スマホと本体を一緒に回しても、針は同じ方向を指しつづける
  hl.push(kit.addView({
    canvas: $('#gl-hl-link'),
    init(v) {
      v.u = kit.makeUnit(); v.ph = kit.makePhone(); v.flat = new kit.THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root);
      v.u.root.position.x = 0.06; v.flat.position.x = -0.062; v.group.add(v.u.root, v.flat);
      v.sh = kit.makeShadow(); v.sh.position.set(0.06, -0.0217, 0); v.group.add(v.sh); v.dur = 9; v.h = 0;
      v.flat.position.y = -0.0172; v.ps = kit.makeShadow(0.2); v.ps.scale.x = 0.56; v.pg = new kit.THREE.Group(); v.pg.add(v.ps); v.pg.position.set(-0.062, -0.0217, 0); v.group.add(v.pg);
    },
    update(v, t, dt) {
      // 向きを変える → 止まる、を繰り返す。実物の針は少し遅れて追いつく
      const q = t % 9, a = reduced ? 0.5 : 0.05 + 0.6 * smooth(0.5, 2.2, q) - 1.15 * smooth(3.4, 5.6, q) + 0.55 * smooth(6.8, 8.6, q);
      v.h = reduced ? -a : angDamp(v.h, -a, 9, dt);
      v.u.root.rotation.y = v.flat.rotation.y = v.pg.rotation.y = a; v.u.setHeading(v.h); v.ph.draw(a);
      v.look(-0.16 + 0.05 * Math.sin(t * 0.35), 0.66, 0.36, { target: [0.002, -0.006, 0], y: 0.045, minAspect: 1.55 });
    },
  }));
  // 4. 中身：最初からバラバラ。勢いよく集まり、最後はゆっくり（iPhone 17 Pro の分解の見せ方）
  hl.push(kit.addView({
    canvas: $('#gl-hl-inside'),
    init(v) { v.u = kit.makeUnit({ full: true }); v.ax = new kit.THREE.Group(); v.ax.rotation.z = -Math.PI / 2; v.ax.add(v.u.root); v.group.add(v.ax); v.dur = 8; },
    update(v, t) {
      const q = reduced ? 1.2 : t % 8, a = q < 5.2 ? lerp(1, 0.76, outExpo(q / 5.2)) : lerp(0.76, 1, smooth(5.2, 7.9, q));
      v.u.setExplode(a, 1); v.u.root.rotation.y = -1.75; v.u.setHeading(0.8);
      v.look(0.82 - 0.12 * smooth(0, 5, q), 0.3, lerp(0.3, 0.42, a), { x: 0.04, y: 0.01, minAspect: 1.8 });
    },
  }));

  // ---- 画面のドアップから引くと、スマホと Mark 1 が一緒に回っている ----
  const reveal = { p: 0 };
  kit.addView({
    canvas: $('#gl-reveal'),
    init(v) {
      v.ph = kit.makePhone(); v.flat = new kit.THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root); v.u = kit.makeUnit();
      v.ps = kit.makeShadow(0.2); v.ps.scale.x = 0.56; v.pg = new kit.THREE.Group(); v.pg.add(v.ps); v.sh = kit.makeShadow(); v.h = 0;
      v.group.add(v.flat, v.u.root, v.pg, v.sh);
    },
    update(v, t, dt) {
      const p = reduced ? 1 : reveal.p, k = smooth(0.2, 0.82, p), asp = v.camera.aspect, a = reduced ? 0.5 : Math.sin(t * 0.75) * 0.5 * (1 + 0.9 * (1 - k)) + Math.sin(t * 0.31) * 0.2;
      v.ph.glass.material.opacity = 0.32 * smooth(0.5, 1, k);
      v.h = angDamp(v.h, -a, reduced ? 60 : 9, dt);
      const px = -0.064 * k, mx = lerp(0.18, 0.06, k), near = 0.061 / (0.4987 * asp), far = 0.47 * Math.max(1, 1.5 / asp), off = 0.0215 * (1 - k);
      v.flat.position.set(px, -0.0172, 0); v.pg.position.set(px, -0.0217, 0); v.u.root.position.x = v.sh.position.x = mx; v.sh.position.y = -0.0217;
      v.flat.rotation.y = v.pg.rotation.y = v.u.root.rotation.y = a; v.u.setHeading(v.h); v.ph.draw(a);
      // はじめはカメラがスマホと一緒に回る（画面の中だけが動いて見える）。引くにつれて机の上から見る目になる
      v.look(a * (1 - k) - 0.14 * k, lerp(1.56, 0.8, smooth(0.35, 1, k)), near * (far / near) ** k,
        { target: [px * (1 - k) - off * Math.sin(a), lerp(-0.0125, -0.006, k), -off * Math.cos(a)], y: 0.055 * k, minAspect: 0.01 });
    },
  });

  // ---- 組み替え：浮き上がって分かれ、中身だけを残して外の色が入れ替わる ----
  const SKIN = ['Shell', 'Dial', 'Base', 'Lid', 'SectorP'], MIX = [['black', 'black'], ['white', 'black'], ['white', 'white'], ['black', 'white']];
  kit.addView({
    canvas: $('#gl-mod'),
    init(v) { v.u = kit.makeUnit({ full: true, own: true }); v.group.add(v.u.root); v.sh = kit.makeShadow(); v.sh.material = v.sh.material.clone(); v.sh.position.y = -0.0217; v.group.add(v.sh); v.mix = 0; },
    update(v, t) {
      const L = 6.4, q = reduced ? 0 : t % L, i = reduced ? 1 : Math.floor(t / L + 0.5) % MIX.length;   // 見えなくなった真ん中で色を替える
      if (v.mix !== i) { v.mix = i; v.u.setColors(...MIX[i]); }
      const open = smooth(0.9, 2.5, q) * (1 - smooth(4, 5.6, q)), f = 1 - smooth(2.4, 3.05, q) * (1 - smooth(3.35, 4, q));
      v.u.setExplode(open * 0.62); for (const n of SKIN) v.u.setFade(n, f);
      v.u.root.rotation.y = reduced ? 0.4 : 0.4 + t / L * TAU / 2; v.u.setHeading(reduced ? 0.6 : Math.sin(t * 0.7) * 0.9);
      v.sh.material.opacity = 1 - clamp(open * 3); v.look(0, lerp(0.42, 0.2, open), lerp(0.3, 0.45, open), { minAspect: 0.95 });
    },
  });

  // ---- しくみの山場：透けた本体の中で、サーボの 108° が文字盤の 360° になる ----
  const gear = { p: reduced ? 1 : 0, onDraw: null };
  kit.addView({
    canvas: $('#gl-gear'),
    init(v) {
      v.u = kit.makeUnit({ full: true, own: true }); v.group.add(v.u.root); v.k = gear.p;
      for (const [n, f] of [['Shell', 0.1], ['Base', 0.07], ['Battery', 0.07], ['AtomLite', 0.07], ['Lid', 0.07], ['Dial', 0.34]]) v.u.setFade(n, f);
    },
    update(v, t, dt) {
      v.k = reduced ? 1 : damp(v.k, gear.p, 7, dt);
      const turn = smooth(0.12, 0.8, v.k), e = 0.004;   // 一周ぴったりだと扇形歯車が反対の端へ飛ぶので、ごくわずか手前で止める
      v.u.setHeading(lerp(Math.PI - e, -Math.PI + e, turn)); v.u.root.rotation.y = lerp(0.5, -0.35, smooth(0, 1, v.k));
      v.look(0.25, lerp(0.5, 0.95, smooth(0, 0.9, v.k)), lerp(0.27, 0.29, v.k), { target: [0.002, 0.002, 0], y: 0.055, minAspect: 1 });
      gear.onDraw?.(turn);
    },
  });

  // ---- 最後：角で立つ ----
  kit.addView({
    canvas: $('#gl-end'),
    init(v) { v.b = kit.makeBalanced(kit.makeUnit()); v.group.add(v.b.root); },
    update(v, t) { v.b.sway(reduced ? 0 : t); v.look(0, 0.16, 0.27, { target: [0, 0.04, 0], minAspect: 0.9 }); },
  });

  // ---- Take a closer look ----
  const spin = dragSpin($('#gl-closer'), { onStart: () => $('.closer').classList.add('is-touched') });
  const C = { state: 'size', axis: 'v', part: null, flip: 0, pend: null };
  const ALL = ['Shell', 'Dial', 'SectorP', 'AtomLite', 'Lid', 'Servo', 'Battery', 'Base'];
  const AX = { v: 0, h: -Math.PI / 2, d: -Math.PI / 4 };
  // show: はっきり見せる部品（省略 = 全部）、ghost: それ以外の濃さ、dial: 文字盤だけの濃さ
  const S = {
    whole: { az: 0, el: FRONT, dist: 0.27 },
    size: { az: 0, el: 0.3, dist: 0.3, dims: 1 },
    colors: { az: 0, el: FRONT, dist: 0.27 },
    modular: { az: 0.35, el: 0.22, dist: 0.56, ex: 1 },
    dial: { az: 0.25, el: 1.02, dist: 0.215, target: [0, 0.015, 0] },
    gears: { az: 0.5, el: 0.8, dist: 0.205, target: [0.004, 0.008, 0], show: ['SectorP'], ghost: 0.12, dial: 0.28 },
    servo: { az: 0.95, el: 0.5, dist: 0.17, target: [0.018, 0, 0], show: ['Servo', 'SectorP'], ghost: 0.07 },
    brain: { az: -0.6, el: 0.75, dist: 0.2, target: [-0.015, 0.008, 0], show: ['AtomLite', 'Lid'], ghost: 0.07 },
    power: { az: -0.7, el: 0.35, dist: 0.19, target: [0, -0.01, 0], show: ['Battery'], ghost: 0.07 },
    app: { az: 0, el: 0.95, dist: 0.4, phone: 1, show: [], ghost: 0 },   // アプリの説明なので、スマホだけを見せる
  };
  const mobile = () => innerWidth < 900;
  const closer = kit.addView({
    canvas: $('#gl-closer'),
    init(v) {
      v.u = kit.makeUnit({ full: true, own: true }); v.ax = new kit.THREE.Group(); v.ax.add(v.u.root); v.group.add(v.ax);
      v.sh = kit.makeShadow(); v.sh.position.y = -0.0217; v.group.add(v.sh);
      v.ph = kit.makePhone(); v.flat = new kit.THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root); v.flat.position.y = -0.012; v.group.add(v.flat);
      v.c = { az: 0, el: FRONT, dist: 0.27, tx: 0, ty: 0, tz: 0, x: mobile() ? 0 : 0.14, w: 0, ex: 0, rot: 0, ph: 0, head: 0, dims: 0 };
      v.f = Object.fromEntries(ALL.map((k) => [k, 1]));
    },
    update(v, t, _, dt) {
      const s = S[C.state], c = v.c, k = reduced ? 60 : 4.2, tg = s.target || [0, 0, 0], side = s.ex && C.axis === 'h';
      spin.tick(dt);
      c.az = damp(c.az, side ? 0.7 : s.az, k, dt); c.el = damp(c.el, s.el, k, dt); c.dist = damp(c.dist, side ? 0.64 : s.dist, k, dt);
      c.tx = damp(c.tx, tg[0], k, dt); c.ty = damp(c.ty, tg[1], k, dt); c.tz = damp(c.tz, tg[2], k, dt);
      c.x = damp(c.x, mobile() ? 0 : C.state === 'modular' ? 0.165 : 0.14, k, dt); c.dims = damp(c.dims, s.dims || 0, reduced ? 60 : 5, dt);
      c.ex = damp(c.ex, s.ex || 0, reduced ? 60 : 3, dt); c.rot = damp(c.rot, s.ex ? AX[C.axis] : 0, k, dt); c.ph = damp(c.ph, s.phone || 0, k, dt);
      // 色の入れ替え：速く 1 回転し、真ん中で色を変える
      let flip = 0;
      if (C.pend) {
        C.flip += dt / (reduced ? 0.01 : 0.75); flip = smooth(0, 1, C.flip) * TAU;
        if (C.flip > 0.5 && (v.u.body !== C.pend[0] || v.u.dial !== C.pend[1])) v.u.setColors(...C.pend);
        if (C.flip >= 1) { C.pend = null; C.flip = 0; flip = 0; }
      }
      const link = reduced ? 0.3 : Math.sin(t * 0.8) * 0.6, yaw = spin.yaw + flip + link * c.ph;
      v.ax.rotation.z = c.rot; c.w = damp(c.w, C.axis === 'h' ? 1 : 0, k, dt); v.u.root.rotation.y = yaw - 1.75 * c.w * clamp(c.ex); v.u.setExplode(c.ex, c.w);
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
      v.sh.material.opacity = (1 - c.ph) * (1 - clamp(c.ex * 4)) * smooth(-0.02, 0.15, el);
      v.flat.visible = c.ph > 0.02; v.flat.position.x = lerp(0.3, 0, c.ph); v.flat.rotation.y = yaw;
      if (v.flat.visible) v.ph.draw(link);
      const wide = C.state === 'modular';
      v.look(c.az, el, c.dist, { target: [c.tx, c.ty, c.tz], x: c.x, y: 0.02, minAspect: mobile() ? (wide ? 1.25 : 1.05) : 1.2 });
    },
  });
  // サイズ：本体の端に合わせて、幅と厚さの寸法線を重ねる
  const dimAt = new kit.THREE.Vector3();
  closer.overlay = (v, g, w, h) => {
    const a = v.c.dims; if (a < 0.02) return;
    const px = w / v.canvas.clientWidth, at = (x, y, z) => { dimAt.set(x, y, z).applyMatrix4(v.u.root.matrixWorld).project(v.camera); return [(dimAt.x + 1) / 2 * w, (1 - dimAt.y) / 2 * h]; };
    const R = 0.03775, T = 0.02155, o = 0.009, line = ([x, y], [X, Y], text, dx, dy, align) => {
      const n = Math.hypot(X - x, Y - y) || 1, ux = (Y - y) / n * 6 * px, uy = -(X - x) / n * 6 * px;
      g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); for (const [p, q] of [[x, y], [X, Y]]) { g.moveTo(p - ux, q - uy); g.lineTo(p + ux, q + uy); } g.stroke();
      g.textAlign = align; g.fillText(text, (x + X) / 2 + dx * px, (y + Y) / 2 + dy * px);
    };
    g.save(); g.globalAlpha = a; g.strokeStyle = '#6e6e73'; g.fillStyle = '#1d1d1f'; g.lineWidth = 1.2 * px; g.textBaseline = 'middle'; g.font = `600 ${15 * px}px "Instrument Sans Variable", sans-serif`;
    line(at(-R, -T, R + o), at(R, -T, R + o), '75.5 mm', 0, 20, 'center'); line(at(R + o, -T, R), at(R + o, T, R), '43.1 mm', 14, 0, 'left');
    g.restore();
  };

  return {
    kit, hero, hl, reveal, gear,
    closer: {
      go(state) { C.state = state; C.part = null; spin.home(); },
      colors(body, dial) { C.pend = [body, dial]; C.flip = 0; spin.home(); },
      axis(a) { C.axis = a; }, part(p) { C.part = p; },
    },
  };
}
