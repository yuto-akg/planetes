// アプリの針と、本物の針。スクロールに合わせて、選ぶ → 計算 → 送る → 届く → 組み上がる → 一緒に回る
import { clamp, smooth, angDamp, lerp, LINE } from './kit.js';

// 場面の区切りは、top.js の STEPS（字幕）と合わせてある
const ANGLE = 42, TURN = ANGLE * Math.PI / 180;   // 送る角度の例。画面の針の向きと同じ
const W = 390, H = 844, NAME_Y = 135, DIAL_Y = 350;   // appscreen.js の画面の寸法（pt）

export function addLinkScene(kit, canvas, { reduced }) {
  const { THREE } = kit, link = { p: reduced ? 1 : 0 };
  const dots = (n, size, opacity = 1) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, depthWrite: false, toneMapped: false, map: round, alphaTest: 0.01 }));
    m.frustumCulled = false; m.renderOrder = 12; return m;
  };
  const round = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(0.45, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  // いつも同じ並びになる乱数
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const PARTS = ['Base', 'Battery', 'Servo', 'Lid', 'SectorP', 'Dial', 'Shell'];   // マイコンは先に届いているので入れない

  kit.addView({
    canvas,
    init(v) {
      v.ph = kit.makePhone(); v.flat = new THREE.Group(); v.ph.root.rotation.x = -Math.PI / 2; v.flat.add(v.ph.root);
      v.ps = kit.makeShadow(0.2); v.ps.scale.x = 0.56; v.pg = new THREE.Group(); v.pg.add(v.ps);
      v.u = kit.makeUnit({ full: true, own: true }); v.sh = kit.makeShadow(); v.sh.material = v.sh.material.clone(); v.sh.position.y = -0.0217; v.h = -TURN;
      v.group.add(v.flat, v.pg, v.u.root, v.sh);
      // スマホの画面に重ねる板：波紋と、流れる数字
      const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; v.g = c.getContext('2d'); v.tex = new THREE.CanvasTexture(c); v.tex.colorSpace = THREE.SRGBColorSpace;
      v.over = new THREE.Mesh(new THREE.PlaneGeometry(0.067, 0.1451), new THREE.MeshBasicMaterial({ map: v.tex, transparent: true, depthWrite: false, toneMapped: false })); v.over.position.z = 0.0047; v.over.renderOrder = 10; v.ph.root.add(v.over);
      v.cols = Array.from({ length: 19 }, (_, i) => ({ x: 15 + i * 20, off: rnd() * 60, speed: 5 + rnd() * 9 }));
      // 雲：いくつかの丸の中に散らした点
      v.cloud = dots(900, 0.0026); const cp = v.cloud.geometry.attributes.position;
      const puff = [[0, 0, 0.026], [-0.026, -0.005, 0.019], [0.027, -0.004, 0.02], [-0.011, 0.012, 0.018], [0.014, 0.013, 0.017]];
      for (let i = 0; i < cp.count; i++) { const [x, y, r] = puff[i % 5], a = rnd() * 6.283, q = r * Math.sqrt(rnd()); cp.setXYZ(i, x + Math.cos(a) * q, Math.max(-0.016, y + Math.sin(a) * q), (rnd() - 0.5) * 0.02); }
      v.cloud.position.set(0, 0.04, -0.035); v.group.add(v.cloud);
      // 飛んでいく角度の粒
      v.fly = dots(620, 0.0032); v.seeds = Array.from({ length: 620 }, () => [rnd(), rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
      const col = v.fly.geometry.attributes.color; for (let i = 0; i < col.count; i++) if (i % 3 === 0) col.setXYZ(i, 1, 0.32, 0.3);
      v.group.add(v.fly);
      // 本体の形に広がる粒：外装と土台の表面から拾う
      v.form = dots(1500, 0.0017); v.goal = []; v.u.root.updateMatrixWorld(true); const q = new THREE.Vector3();
      const mesh = []; for (const n of ['Shell', 'Base']) v.u.movers[n].traverse((o) => { if (o.isMesh) mesh.push(o); });
      for (let i = 0; i < 1500; i++) { const o = mesh[i % mesh.length], a = o.geometry.attributes.position; q.fromBufferAttribute(a, Math.floor(rnd() * a.count)).applyMatrix4(o.matrixWorld); v.goal.push([q.x, q.y, q.z, rnd()]); }
      v.u.root.add(v.form);
      // マイコンの光
      v.led = new THREE.Sprite(new THREE.SpriteMaterial({ map: round, color: 0xff514c, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); v.led.position.set(-0.017, 0.0125, 0); v.led.renderOrder = 13; v.u.root.add(v.led);
    },
    update(v, t, dt) {
      const p = reduced ? 1 : link.p, asp = v.camera.aspect;
      const near = smooth(0, 0.1, p), wide = smooth(0.33, 0.43, p), light = smooth(0.57, 0.66, p), desk = smooth(0.8, 0.86, p);
      // 最後は、スマホと本体を一緒に回す。それまでは同じ角度で止めておく
      const a = reduced ? TURN : TURN + desk * (Math.sin(t * 0.75) * 0.5 - 0.5);
      v.h = p < 0.8 ? -a + 2.6 * (1 - smooth(0.74, 0.8, p)) :   // 組み上がると、文字盤が目的地を見つける
        angDamp(v.h, -a, reduced ? 60 : 9, dt);
      const px = -0.066 * wide, mx = 0.062;
      v.flat.position.set(px, -0.0172, 0); v.pg.position.set(px, -0.0217, 0); v.u.root.position.x = v.sh.position.x = mx;
      v.flat.rotation.y = v.pg.rotation.y = v.u.root.rotation.y = a; v.ph.draw(a); v.ph.glass.material.opacity = 0.32 * wide; v.ps.visible = light > 0;
      v.u.setHeading(v.h);

      // 画面：1 選ぶ → 2 数字が流れて角度になる
      const tap = clamp((p - 0.085) / 0.07), calc = smooth(0.16, 0.2, p) * (1 - smooth(0.36, 0.43, p)), found = smooth(0.25, 0.3, p);
      v.over.visible = (tap > 0 && tap < 1) || calc > 0.01;
      if (v.over.visible) {
        const g = v.g; g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 52); g.clip(); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (tap > 0 && tap < 1) {
          g.globalAlpha = Math.sin(tap * Math.PI); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(120, NAME_Y - 21, 150, 42, 21); g.fill();
          g.strokeStyle = '#ff514c'; g.lineWidth = 3; g.globalAlpha = 1 - tap; g.beginPath(); g.arc(195, NAME_Y, 14 + tap * 90, 0, 7); g.stroke();
        }
        if (calc > 0.01) {
          g.globalAlpha = calc * 0.94; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.font = '500 17px "Instrument Sans Variable", sans-serif';
          for (const c of v.cols) for (let r = 0; r < 34; r++) {
            const head = (c.off + t * c.speed) % 46, d = head - r; if (d < 0 || d > 15) continue;
            g.globalAlpha = calc * (1 - d / 15) * (1 - found * 0.86); g.fillStyle = d < 1 ? '#ff514c' : '#fff'; g.fillText(String(Math.floor(Math.abs(Math.sin(r * 12.9 + c.x * 78.2 + Math.floor(t * 5 + r) * 3.1) * 1e4)) % 10), c.x, 14 + r * 25);
          }
          g.globalAlpha = calc * found; g.fillStyle = '#fff'; g.font = '600 118px "Instrument Sans Variable", sans-serif'; g.fillText(`${Math.round(lerp(0, ANGLE, smooth(0.25, 0.31, p)))}°`, 208, DIAL_Y);
        }
        g.restore(); v.tex.needsUpdate = true;
      }

      // 3 送る：スマホ → 雲 → マイコン
      const cloud = smooth(0.35, 0.42, p) * (1 - smooth(0.52, 0.57, p)), go = clamp((p - 0.35) / 0.17);
      v.cloud.visible = cloud > 0.01; v.cloud.material.opacity = cloud * 0.9; v.cloud.position.x = Math.sin(t * 0.4) * 0.002;
      v.fly.visible = go > 0 && go < 1;
      const tx = mx - 0.017 * Math.cos(a), tz = 0.017 * Math.sin(a), ty = 0.01, C = v.cloud.position;
      if (v.fly.visible) {
        const b = v.fly.geometry.attributes.position;
        v.seeds.forEach(([d, x, y, z], i) => {
          const s = clamp((go - d * 0.5) / 0.5), up = s < 0.5, e = smooth(0, 1, up ? s * 2 : s * 2 - 1), j = Math.sin(s * Math.PI * 2) ** 2 * 0.012 + (s === 0 ? 0 : 0.003), k = Math.sin(e * Math.PI) * 0.02;
          const A = up ? [px + x * 0.03, -0.012, y * 0.03] : [C.x + x * 0.05, C.y, C.z], B = up ? [C.x + x * 0.05, C.y, C.z] : [tx, ty, tz];
          if (s <= 0 || s >= 1) b.setXYZ(i, 0, -9, 0); else b.setXYZ(i, lerp(A[0], B[0], e) + x * j, lerp(A[1], B[1], e) + k + y * j, lerp(A[2], B[2], e) + z * j);
        });
        b.needsUpdate = true;
      }

      // 4 届く：マイコンが 3 回光る
      v.u.setFade('AtomLite', smooth(0.36, 0.42, p));
      const got = clamp((p - 0.47) / 0.1), blink = got > 0 && got < 1 ? Math.abs(Math.sin(got * Math.PI * 3)) : 0; v.led.material.opacity = blink * 0.85; v.led.visible = blink > 0.01; v.led.scale.setScalar(0.012 + blink * 0.022);

      // 5 組み上がる：粒が本体の形に広がり、部品が順に集まる
      const grow = smooth(0.56, 0.67, p), gone = smooth(0.7, 0.78, p); v.form.visible = grow > 0 && gone < 1; v.form.material.opacity = smooth(0.56, 0.59, p) * (1 - gone) * 0.9; v.form.material.color.setScalar(lerp(1, 0.15, smooth(0.585, 0.615, p)));
      if (v.form.visible) {
        const b = v.form.geometry.attributes.position;
        v.goal.forEach(([x, y, z, r], i) => { const e = smooth(r * 0.4, 0.6 + r * 0.4, grow), w = (1 - e) * e * 5 * (r - 0.3), c = Math.cos(w), s = Math.sin(w), q = e + Math.sin(e * Math.PI) * 0.5 * r, X = lerp(-0.017, x, q), Z = z * q; b.setXYZ(i, X * c - Z * s, lerp(0.01, y, e) + Math.sin(e * Math.PI) * 0.02 * r, X * s + Z * c); });
        b.needsUpdate = true;
      }
      PARTS.forEach((n, i) => {
        const e = smooth(0, 1, clamp((p - 0.61 - i * 0.014) / 0.105)), o = 1 - e, g = v.u.movers[n], d = i * 2.4;
        g.position.set(Math.cos(d) * 0.05 * o, LINE[n] * 0.45 * o + 0.012 * o, Math.sin(d) * 0.04 * o); g.rotation.y = o * (i % 2 ? -1.3 : 1.3); v.u.setFade(n, smooth(0, 0.45, e));
      });
      v.sh.material.opacity = smooth(0.7, 0.8, p);

      // カメラ：文字盤のアップ → スマホ全体 → 机の上。スマホと一緒に回る視点から、上から見る視点へ
      const d0 = 0.061 / (0.4987 * asp), d1 = Math.max(0.42, 0.1 / (0.4987 * asp)), d2 = 0.47 * Math.max(1, 1.5 / asp), off = 0.0125 * (1 - near);
      const dist = wide > 0 ? lerp(d1, d2, wide) : d0 * (d1 / d0) ** near;
      v.look(a * (1 - wide) - 0.14 * wide, lerp(1.56, 0.8, wide), dist, { target: [-off * Math.sin(a), lerp(-0.0125, 0.006 * (1 - light) - 0.006, wide), -off * Math.cos(a) * 1.7], y: lerp(0.075 * near, 0.075, wide), minAspect: 0.01 });
    },
  });
  return link;
}
