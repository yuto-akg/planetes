// アプリの針と、本物の針。スクロールに合わせて、選ぶ → 計算 → 送る → 読み込む → 組み立てる → 一緒に回る
import { clamp, smooth, angDamp, lerp } from './kit.js';

// 場面の区切りは、top.js の STEPS（字幕）と合わせてある
const W = 390, H = 844, NAME_Y = 135, GREEN = 0x3dff8a;   // W, H, NAME_Y：appscreen.js の画面の寸法（pt）
const span = (p, a, b) => clamp((p - a) / (b - a));
// 組み立ての順番：[部品, 始まり, 終わり, 入ってくる向き（m）]。マイコンは、歯車のあとに自分で入る
const PARTS = [
  ['Base', 0.575, 0.62, [0, -0.02, 0]], ['Battery', 0.61, 0.665, [0.1, 0.035, 0]], ['Servo', 0.645, 0.7, [0.1, 0.04, 0.03]], ['Lid', 0.68, 0.73, [0.1, 0.045, -0.02]],
  ['SectorP', 0.71, 0.755, [0.09, 0.045, 0.02]], ['Dial', 0.785, 0.83, [0.07, 0.06, 0]], ['Shell', 0.805, 0.86, [0.12, 0.05, 0]],
];
const ATOM = [0.745, 0.8], SLOT = [-0.017, 0.0053];   // SLOT：マイコンが収まる場所（本体の中心から x, y）

export function addLinkScene(kit, canvas, { reduced }) {
  const { THREE } = kit, link = { p: reduced ? 1 : 0 };
  // 0 と 1 の文字を、点として飛ばす
  const glyph = (ch) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.font = '700 58px Consolas, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 35); return new THREE.CanvasTexture(c);
  };
  const maps = [glyph('0'), glyph('1')];
  const bits = (n, size) => maps.map((map) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map, color: GREEN, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, alphaTest: 0.05 })); m.frustumCulled = false; m.renderOrder = 12; return m;
  });
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };   // いつも同じ並びになる乱数
  const at = new THREE.Vector3(), LANES = 3, PER = 18;

  const view = kit.addView({
    canvas,
    init(v) {
      v.ph = kit.makePhone(); v.flat = new THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root);
      v.ps = kit.makeShadow(0.2); v.ps.scale.x = 0.56; v.pg = new THREE.Group(); v.pg.add(v.ps);
      v.u = kit.makeUnit({ full: true, own: true }); v.sh = kit.makeShadow(); v.sh.material = v.sh.material.clone(); v.sh.position.y = -0.0217; v.h = 0;
      v.group.add(v.flat, v.pg, v.u.root, v.sh);
      // スマホの画面に重ねる板：波紋と、流れる 0 と 1
      const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; v.g = c.getContext('2d'); v.tex = new THREE.CanvasTexture(c); v.tex.colorSpace = THREE.SRGBColorSpace;
      v.over = new THREE.Mesh(new THREE.PlaneGeometry(0.067, 0.1451), new THREE.MeshBasicMaterial({ map: v.tex, transparent: true, depthWrite: false, toneMapped: false })); v.over.position.z = 0.0047; v.over.renderOrder = 10; v.ph.root.add(v.over);
      v.cols = Array.from({ length: 19 }, (_, i) => ({ x: 15 + i * 20, off: rnd() * 60, speed: 6 + rnd() * 10 }));
      // 雲：0 と 1 を、雲の形に並べる
      const puff = [[0, 0.002, 0.021], [-0.023, -0.004, 0.015], [0.024, -0.003, 0.016], [-0.01, 0.011, 0.015], [0.012, 0.012, 0.014]], spots = [[], []];
      for (let y = -0.014; y < 0.03; y += 0.0082) for (let x = -0.042; x < 0.044; x += 0.0072) if (puff.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) spots[rnd() < 0.5 ? 0 : 1].push([x, y]);
      v.cloud = bits(Math.max(spots[0].length, spots[1].length), 0.02); v.sky = new THREE.Group(); v.sky.add(...v.cloud); v.sky.position.set(0, 0.044, -0.035); v.group.add(v.sky);
      v.cloud.forEach((m, k) => { const b = m.geometry.attributes.position; for (let i = 0; i < b.count; i++) { const s = spots[k][i]; b.setXYZ(i, s ? s[0] : 0, s ? s[1] : -9, 0); } });
      v.line = bits(LANES * PER, 0.021); v.group.add(...v.line);   // 送られていく 0 と 1 の列
    },
    update(v, t, dt) {
      const p = reduced ? 1 : link.p, asp = v.camera.aspect;
      const near = smooth(0.012, 0.085, p), wide = smooth(0.305, 0.385, p), light = smooth(0.56, 0.62, p), desk = smooth(0.86, 0.91, p);
      // スマホは、ずっとゆっくり向きを変えている。はじめはカメラも一緒に回るので、画面の中だけが動いて見える
      const amp = lerp(lerp(1.7, 0.3, wide), 1, desk), a = reduced ? 0.5 : amp * (Math.sin(t * 0.75) * 0.5 + Math.sin(t * 0.31) * 0.2) + 0.3 * wide * (1 - desk);
      const px = -0.066 * wide, mx = 0.062, yaw = a - Math.PI * 2 * (1 - smooth(0.6, 0.87, p));   // 組み立てながら 1 回転
      v.flat.position.set(px, -0.0172, 0); v.pg.position.set(px, -0.0217, 0); v.u.root.position.x = v.sh.position.x = mx;
      v.flat.rotation.y = v.pg.rotation.y = a; v.u.root.rotation.y = yaw; v.ph.draw(a); v.ph.glass.material.opacity = 0.32 * wide; v.ps.visible = light > 0;
      v.h = p < 0.9 ? -yaw + 2.4 * (1 - smooth(0.84, 0.9, p)) : angDamp(v.h, -a, reduced ? 60 : 9, dt); v.u.setHeading(v.h);

      // 画面：1 目的地を 2 回たたく → 2 緑の 0 と 1 が流れる
      const tap = span(p, 0.1, 0.185), calc = smooth(0.18, 0.22, p) * (1 - smooth(0.46, 0.53, p));
      v.over.visible = (tap > 0 && tap < 1) || calc > 0.01;
      if (v.over.visible) {
        const g = v.g; g.setTransform(2, 0, 0, 2, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 52); g.clip(); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (tap > 0 && tap < 1) {
          const r = (tap * 2) % 1; g.globalAlpha = Math.min(1, Math.sin(tap * Math.PI) * 2) * 0.16; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(120, NAME_Y - 21, 150, 42, 21); g.fill();
          g.strokeStyle = g.fillStyle = '#ff514c'; g.lineWidth = 4; g.globalAlpha = 1 - r; g.beginPath(); g.arc(195, NAME_Y, 16 + r * 84, 0, 7); g.stroke(); g.globalAlpha = (1 - r) * 0.35; g.beginPath(); g.arc(195, NAME_Y, 22, 0, 7); g.fill();
        }
        if (calc > 0.01) {
          g.globalAlpha = calc; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.font = '700 19px Consolas, Menlo, monospace';
          for (const c of v.cols) for (let r = 0; r < 34; r++) {
            const d = (c.off + t * c.speed) % 50 - r; if (d < 0 || d > 18) continue;
            g.globalAlpha = calc * (1 - d / 18); g.fillStyle = d < 1 ? '#d9ffe6' : '#22e06a'; g.fillText(Math.sin(r * 12.9 + c.x * 78.2 + Math.floor(t * 4 + r) * 3.1) > 0 ? '1' : '0', c.x, 14 + r * 25);
          }
        }
        g.restore(); v.tex.needsUpdate = true;
      }

      // マイコン：はじめは宙に浮いていて、最後に自分の場所へ入る
      const lift = smooth(0.565, 0.61, p), c = Math.cos(yaw), s = Math.sin(yaw), home = smooth(0, 1, span(p, ...ATOM));
      const local = (x, z) => [x * c - z * s, x * s + z * c], ay = lerp(0.004, 0.062, lift) + (reduced ? 0 : Math.sin(t * 1.6) * 0.0012), [lx, lz] = local(-0.004 * lift, -0.012 * lift);
      v.u.movers.AtomLite.position.set((lx - SLOT[0]) * (1 - smooth(0, 0.6, home)), (ay - SLOT[1]) * (1 - smooth(0.35, 1, home)), lz * (1 - smooth(0, 0.6, home))); v.u.setFade('AtomLite', smooth(0.31, 0.37, p));

      // 3 送る：0 と 1 の列が、スマホ → 雲 → マイコンへ流れつづける
      const head = span(p, 0.33, 0.43), tail = span(p, 0.5, 0.56), sky = smooth(0.32, 0.38, p) * (1 - smooth(0.53, 0.57, p)), C = v.sky.position, run = head > 0 && tail < 1;
      v.sky.visible = sky > 0.01; v.line.forEach((m) => { m.visible = run; });
      if (v.sky.visible) v.cloud.forEach((m, k) => { m.material.opacity = sky; const b = m.geometry.attributes.color; for (let i = 0; i < b.count; i++) b.setXYZ(i, ...Array(3).fill(0.25 + 0.75 * Math.abs(Math.sin(i * 7.3 + k * 2 + Math.floor(t * 5 + i * 0.37) * 1.7)))); b.needsUpdate = true; });
      if (run) v.line.forEach((m, k) => {
        const b = m.geometry.attributes.position, A = [px - 0.02 * Math.sin(a), -0.011, -0.02 * Math.cos(a)], Z = [mx, 0.01, 0];
        for (let i = 0; i < b.count; i++) {
          const l = i % LANES, q = ((Math.floor(i / LANES) + k * 0.5) / PER + t * 0.09) % 1;   // 0 と 1 を交互に、等間隔で並べる
          if (q > head || q < tail) { b.setXYZ(i, 0, -9, 0); continue; }
          const up = q < 0.5, e = up ? q * 2 : q * 2 - 1, o = (l - (LANES - 1) / 2) * 0.0085 * (0.35 + 0.65 * Math.sin(q * Math.PI)), F = up ? A : [C.x, C.y, C.z], T = up ? [C.x, C.y, C.z] : Z, k1 = Math.sin(e * Math.PI) * 0.012;
          b.setXYZ(i, lerp(F[0], T[0], e) + (up ? -o : o) * 0.7, lerp(F[1], T[1], e) + k1 + o * 0.7, lerp(F[2], T[2], e));
        }
        b.needsUpdate = true;
      });
      v.load = span(p, 0.435, 0.55); v.loadA = smooth(0.42, 0.45, p) * (1 - smooth(0.555, 0.575, p));

      // 5 組み立てる：土台 → 電池 → サーボ → 中板 → 歯車 → マイコン → 文字盤 → 外装
      for (const [n, from, to, [x, y, z]] of PARTS) {
        const e = span(p, from, to), side = 1 - smooth(0, 0.62, e), [X, Z] = local(x * side, z * side);
        v.u.movers[n].position.set(X, y * (1 - smooth(0.4, 1, e)), Z); v.u.setFade(n, smooth(0, 0.3, e));
      }
      v.sh.material.opacity = smooth(0.59, 0.64, p);

      // カメラ：文字盤のアップ → スマホ全体 → 机の上から見る目へ
      // はじめは、白い棒の途中で画面の上端を切る。上の白いページから、棒がのびているように見える
      const seen = asp > 1 ? 0.069 : 0.061, PT = 0.067 / W, d0 = seen / (0.4987 * asp), d1 = Math.max(0.42, 0.1 / (0.4987 * asp)), d2 = 0.47 * Math.max(1, 1.5 / asp), off = ((H / 2 - 350 + 150) * PT - seen / asp / 2) * (1 - near);
      v.look(a * (1 - wide) - 0.14 * wide, lerp(1.56, 0.8, wide), wide > 0 ? lerp(d1, d2, wide) : d0 * (d1 / d0) ** near,
        { target: [-off * Math.sin(a), lerp(-0.0125, 0.006 * (1 - desk) - 0.006, wide), -off * Math.cos(a)], y: 0.075 * near, minAspect: 0.01 });
      at.set(mx, ay, 0);
    },
  });
  // 4 読み込む：マイコンのまわりの目盛りが、受け取った分だけ点いていく
  view.overlay = (v, g, w, h) => {
    if (!(v.loadA > 0.01)) return;
    const k = w / v.canvas.clientWidth, q = at.clone().project(v.camera), x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h, R = 0.145 * Math.min(h, w * 0.75), N = 48, on = Math.round(v.load * N);
    g.save(); g.globalAlpha = v.loadA; g.lineCap = 'round'; g.lineWidth = 2.4 * k;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), hot = i === on - 1; g.strokeStyle = i < on ? (hot ? '#d9ffe6' : '#3dff8a') : 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(x + c * R, y + s * R); g.lineTo(x + c * R * (hot ? 1.22 : 1.12), y + s * R * (hot ? 1.22 : 1.12)); g.stroke(); }
    g.restore();
  };
  return link;
}
