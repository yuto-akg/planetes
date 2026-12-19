// アプリの針と、本物の針。スクロールに合わせて、選ぶ → 計算 → 空に吸い込まれる → マイコンに吸い込まれる → 組み立てる → 一緒に回る
import { clamp, smooth, angDamp, lerp } from './kit.js';

// 場面の区切りは、top.js の STEPS（字幕）と合わせてある
const W = 390, H = 844, NAME_Y = 102, RES = 1.5;   // W, H, NAME_Y：appscreen.js の画面の寸法（pt）
const span = (p, a, b) => clamp((p - a) / (b - a));
// 組み立ての順番：[部品, 始まり, 終わり, 入ってくる向き（m）]。マイコンは、歯車のあとに自分で入る
const PARTS = [
  ['Base', 0.575, 0.62, [0, -0.02, 0]], ['Battery', 0.61, 0.665, [0.1, 0.035, 0]], ['Servo', 0.645, 0.7, [0.1, 0.04, 0.03]], ['Lid', 0.68, 0.73, [0.1, 0.045, -0.02]],
  ['SectorP', 0.71, 0.755, [0.09, 0.045, 0.02]], ['Dial', 0.785, 0.83, [0.07, 0.06, 0]], ['Shell', 0.805, 0.86, [0.12, 0.05, 0]],
];
const ATOM = [0.745, 0.8], SLOT = [-0.017, 0.0053];   // SLOT：マイコンが収まる場所（本体の中心から x, y）

// 0 と 1 の 1 文字ずつ。自分の番（go）が来ると画面から消え、空へ、そしてマイコンへ吸い込まれる。位置の単位は、スマホの縦の長さ ÷ 303
const COLS = 15, ROWS = 26, FONT = 27, hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const CELLS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const k = Math.floor(i / ROWS), r = i % ROWS, h = (n) => hash(i * 3.7 + n * 911);
  return { i, k, r, u: (k + 0.5) / COLS, v: (r + 0.5) / ROWS, go: 0.03 + h(1) * 0.33 + (r / ROWS) * 0.09, up: 0.25 * (0.8 + h(2) * 0.2), down: 0.27 * (0.75 + h(3) * 0.25),
    sky: [135 + (h(4) - 0.5) * 120, 24 + h(5) * 30], from: [-12 + (h(6) - 0.5) * 170, 24 + h(7) * 30], spin: h(8) < 0.5 ? -1 : 1, ph: h(9) * 6.283, wide: 0.5 + h(10), hot: h(11) < 0.16, end: [(h(12) - 0.5) * 30, (h(13) - 0.5) * 14] };
});
const GAP = 0.02, digit = (c, t) => (hash(c.i + Math.floor(t * 3 + c.i * 0.37)) > 0.5 ? 1 : 0);

export function addLinkScene(kit, canvas, { reduced }) {
  const { THREE } = kit, link = { p: reduced ? 1 : 0 }, at = new THREE.Vector3(), tmp = new THREE.Vector3();
  // 文字の絵を先に作っておき、貼るだけにする（毎コマ文字を描くより軽い）
  const S = 48, sheet = document.createElement('canvas'); sheet.width = S * 2; sheet.height = S * 2;   // 横：0 と 1、縦：緑と白
  { const g = sheet.getContext('2d', { willReadFrequently: true }); g.font = `700 ${S * 50 / 64}px Consolas, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; ['#3dff8a', '#e2ffec'].forEach((c, y) => { g.fillStyle = c; ['0', '1'].forEach((ch, x) => g.fillText(ch, (x + 0.5) * S, (y + 0.5) * S + 1.5)); }); }
  let stamp = sheet; createImageBitmap(sheet).then((b) => { stamp = b; }).catch(() => {});

  const view = kit.addView({
    canvas,
    init(v) {
      v.ph = kit.makePhone(); v.flat = new THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root);
      v.ps = kit.makeShadow(0.2); v.ps.scale.x = 0.56; v.pg = new THREE.Group(); v.pg.add(v.ps);
      v.u = kit.makeUnit({ full: true, own: true, skin: true }); v.skinArea = 0.16; v.sh = kit.makeShadow(); v.sh.material = v.sh.material.clone(); v.sh.position.y = -0.0217; v.h = 0;
      v.group.add(v.flat, v.pg, v.u.root, v.sh);
      // スマホの画面に重ねる板：波紋と、流れる 0 と 1
      const c = document.createElement('canvas'); c.width = W * RES; c.height = H * RES; v.g = c.getContext('2d', { willReadFrequently: true }); v.tex = new THREE.CanvasTexture(c); v.tex.colorSpace = THREE.SRGBColorSpace;
      v.over = new THREE.Mesh(new THREE.PlaneGeometry(0.067, 0.1451), new THREE.MeshBasicMaterial({ map: v.tex, transparent: true, depthWrite: false, toneMapped: false })); v.over.position.z = 0.0047; v.over.renderOrder = 10; v.ph.root.add(v.over);
    },
    update(v, t, dt) {
      const p = reduced ? 1 : link.p, asp = v.camera.aspect;
      const near = smooth(0.012, 0.085, p), wide = smooth(0.305, 0.385, p), light = smooth(0.56, 0.62, p), desk = smooth(0.86, 0.91, p);
      // スマホは、ずっとゆっくり向きを変えている。はじめはカメラも一緒に回るので、画面の中だけが動いて見える
      const amp = lerp(lerp(lerp(1.7, 0.3, wide), 0.06, light), 1, desk), a = reduced ? 0.5 : amp * (Math.sin(t * 0.75) * 0.5 + Math.sin(t * 0.31) * 0.2) + 0.3 * wide * (1 - desk);
      const px = -0.066 * wide, mx = 0.062, yaw = lerp(0.3, a, desk);   // 組み立てのあいだは、向きを止めて見せる
      v.flat.position.set(px, -0.0172, 0); v.pg.position.set(px, -0.0217, 0); v.u.root.position.x = v.sh.position.x = mx;
      v.flat.rotation.y = v.pg.rotation.y = a; v.u.root.rotation.y = yaw; v.ph.draw(a); v.ph.glass.material.opacity = 0.32 * wide; v.ps.visible = light > 0;
      v.h = p < 0.9 ? -yaw + 2.4 * (1 - smooth(0.84, 0.9, p)) : angDamp(v.h, -a, reduced ? 60 : 9, dt); v.u.setHeading(v.h);

      // 画面：1 目的地を 2 回たたく → 2 緑の 0 と 1 が流れる
      const tap = span(p, 0.1, 0.185), calc = smooth(0.18, 0.22, p) * (1 - smooth(0.51, 0.55, p));   // 文字が全部飛んでいったら、コンパスに戻る
      v.q = span(p, 0.335, 0.56);
      v.over.visible = (tap > 0 && tap < 1) || calc > 0.01;
      // 板の描きかえは重いので、緑の画面のあいだは 1 秒に 24 回まで。文字が全部出たあとは、黒いまま描きかえない
      v.over.material.opacity = tap > 0 && tap < 1 ? 1 : calc; const empty = v.q > 0.72, due = tap < 1 || (empty ? !v.blank : !(Math.abs(t - v.drawn) < 1 / 24));
      if (v.over.visible && due) {
        v.drawn = t; v.blank = empty;
        const g = v.g; g.setTransform(RES, 0, 0, RES, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 52); g.clip(); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (tap > 0 && tap < 1) {
          const r = (tap * 2) % 1; g.globalAlpha = Math.min(1, Math.sin(tap * Math.PI) * 2) * 0.16; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(120, NAME_Y - 21, 150, 42, 21); g.fill();
          g.strokeStyle = g.fillStyle = '#ff514c'; g.lineWidth = 4; g.globalAlpha = 1 - r; g.beginPath(); g.arc(195, NAME_Y, 16 + r * 84, 0, 7); g.stroke(); g.globalAlpha = (1 - r) * 0.35; g.beginPath(); g.arc(195, NAME_Y, 22, 0, 7); g.fill();
        }
        if (calc > 0.01) {
          g.globalAlpha = tap < 1 ? calc : 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const size = FONT * 64 / 50;
          for (const c of CELLS) {
            const wait = (v.q - c.go) / c.up; if (wait > 0) continue;   // もう飛んでいった文字
            const d = (hash(c.k) * 34 + t * (5 + hash(c.k + 50) * 8)) % 34 - c.r, rain = d < 0 || d > 16 ? 0 : 1 - d / 16, soon = v.q > 0 ? clamp(1 + wait * 5) : 0, a = Math.max(rain, soon); if (a < 0.02) continue;
            g.globalAlpha = (tap < 1 ? calc : 1) * a; g.drawImage(stamp, digit(c, t) * S, d >= 0 && d < 1 ? S : 0, S, S, c.u * W - size / 2, c.v * H - size / 2, size, size);
          }
        }
        g.restore(); v.tex.needsUpdate = true;
      }

      // マイコン：はじめは宙に浮いていて、最後に自分の場所へ入る
      const lift = smooth(0.565, 0.61, p), c = Math.cos(yaw), s = Math.sin(yaw), home = smooth(0, 1, span(p, ...ATOM));
      const local = (x, z) => [x * c - z * s, x * s + z * c], ay = lerp(0.004, 0.062, lift) + (reduced ? 0 : Math.sin(t * 1.6) * 0.0012), [lx, lz] = local(-0.004 * lift, -0.012 * lift);
      v.u.movers.AtomLite.position.set((lx - SLOT[0]) * (1 - smooth(0, 0.6, home)), (ay - SLOT[1]) * (1 - smooth(0.35, 1, home)), lz * (1 - smooth(0, 0.6, home))); v.u.setFade('AtomLite', smooth(0.31, 0.37, p));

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
  // 3 送る・4 受け取る：画面からはがれた 0 と 1 を、絵の上に重ねて描く
  view.overlay = (v, g, w, h) => {
    const q = v.q; if (!(q > 0 && q < 1)) return;
    const on = (o, x, y, z) => { tmp.set(x, y, z); if (o) tmp.applyMatrix4(o.matrixWorld); tmp.project(v.camera); return [(tmp.x + 1) / 2 * w, (1 - tmp.y) / 2 * h]; }, cell = (u, r) => on(v.over, (u - 0.5) * 0.067, (0.5 - r) * 0.1451, 0);
    const k = w / v.canvas.clientWidth, A = on(null, at.x, at.y, at.z), T = cell(0.5, 0), [x0, y0] = cell(0, 0), [x1, y1] = cell(0, 1), len = Math.hypot(x1 - x0, y1 - y0), U = len / 303, big = Math.max(17 * U, 12 * k), start = FONT * len / H; A[1] -= 12 * U;
    // 字幕のまわりを通るときは、文字が読めるように薄くする
    const cy = (52 + h / k * 0.04 + 22) * k, half = Math.min(w * 0.46, w * 0.22 + 60 * k), clear = (x, y) => lerp(0.1, 1, smooth(0, 1, Math.hypot(Math.max(0, Math.abs(x - w / 2) - half) / (60 * k), Math.max(0, Math.abs(y - cy) - 16 * k) / (36 * k))));
    const put = (c, x, y, a, size) => { a *= clear(x, y); if (a < 0.02) return; const s = size * 64 / 50; g.globalAlpha = a; g.drawImage(stamp, digit(c, v.t) * S, c.hot ? S : 0, S, S, x - s / 2, y - s / 2, s, s); }, TAIL = [1, 0.28, 0.1];
    let got = 0; g.save();
    for (const c of CELLS) {
      const s = (q - c.go) / c.up; if (s <= 0) continue;
      if (s < 1) {   // はじめは漂い、だんだん速く空へ
        const P = cell(c.u, c.v);
        for (let z = 2; z >= 0; z--) { const b = s - z * 0.028; if (b <= 0) continue; const e = b ** 2.1, d = Math.sin(b * Math.PI) ** 0.8, o = c.ph + c.spin * b * 5.5; put(c, lerp(P[0], T[0] + c.sky[0] * U, e) + Math.cos(o) * 34 * c.wide * d * U, lerp(P[1], -c.sky[1] * U, e) + (Math.sin(o) * 20 * c.wide - 10) * d * U, TAIL[z], lerp(start, big, Math.sin(Math.min(1, b * 1.3) * Math.PI / 2))); }
        continue;
      }
      const f = (q - c.go - c.up - GAP) / c.down; if (f >= 1) { got++; continue; } if (f <= 0) continue;
      for (let z = 2; z >= 0; z--) { const b = f - z * 0.024; if (b <= 0) continue; const d = Math.sin(b * Math.PI) ** 0.8, o = c.ph + c.spin * b * 6; put(c, lerp(A[0] + c.from[0] * U, A[0] + c.end[0] * U, b ** 1.7) + Math.cos(o) * 26 * c.wide * d * U, lerp(-c.from[1] * U, A[1] + c.end[1] * U, b ** 1.35) + Math.sin(o) * 20 * c.wide * d * U, TAIL[z] * Math.min(1, b * 6) * (1 - b ** 9), lerp(big, big * 0.36, b ** 3)); }
    }
    // 受け取っているあいだ、マイコンがほのかに光る
    const glow = smooth(0, 40, got) * (1 - smooth(0.95, 1, q)), R = 84 * U;
    if (glow > 0.01) { const r = g.createRadialGradient(A[0], A[1], 4 * U, A[0], A[1], R); r.addColorStop(0, 'rgba(61,255,138,.34)'); r.addColorStop(1, 'rgba(61,255,138,0)'); g.globalAlpha = glow * (0.8 + 0.2 * Math.sin(v.t * 9)); g.fillStyle = r; g.fillRect(A[0] - R, A[1] - R, 2 * R, 2 * R); }
    g.restore();
  };
  return link;
}
