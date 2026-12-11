// 「行き先を探すコンパス」の回転映像（three.js 版）。動きは tools/film_motion.json（Blender 版と共通）。
// 本体はばねで向きを変え（行き過ぎて戻る）、針は目的地の方角を指し続けようとして少し遅れて追う。
// カメラは横からの目線 → 上から見下ろす → 戻る、をなめらかにつなぐ。
import { createScene } from '../src/scene.js';
import M from './film_motion.json';

const q = new URLSearchParams(location.search);
const W = +q.get('w') || 1920, H = +q.get('h') || 1080, FPS = M.fps;
const canvas = document.getElementById('c');
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';

const deg = (d) => (d * Math.PI) / 180;
const step = (keys, t) => { let v = keys[0][1]; for (const [k, x] of keys) if (t >= k) v = x; return v; };
// Catmull-Rom（端は端の値を繰り返す）で、カメラのキーをなめらかに通る
export function camAt(t) {
  const K = M.cam; let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)];
  const u = Math.min(1, Math.max(0, (t - p1[0]) / (p2[0] - p1[0])));
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return [1, 2, 3, 4].map((j) => cr(p0[j], p1[j], p2[j], p3[j]));
}

const s3 = await createScene(canvas, { manual: true });
const { renderer } = s3;
renderer.setPixelRatio(1);
renderer.setClearColor(0xf5f5f7, 1);
s3.state.autoSeek = false;
s3.setMode('film');
const view = (t) => { const [az, el, dist, ty] = camAt(t); s3.setView({ az, el, dist, target: [0, ty, 0], idle: false }); };
view(0);
s3.state.headingT = deg(step(M.dest, 0));
for (let i = 0; i < 240; i++) s3.step(1 / 60);   // 最初の状態に落ち着かせる

let yaw = 0, vel = 0;
const { w0, zeta } = M.spring;
function advance(t, dt) {
  const target = deg(step(M.yaw, t));
  for (let i = 0; i < 8; i++) {
    const h = dt / 8;
    vel += (w0 * w0 * (target - yaw) - 2 * zeta * w0 * vel) * h; yaw += vel * h;
  }
  s3.state.yaw = yaw;
  s3.state.headingT = deg(step(M.dest, t)) - yaw;
  view(t);
  s3.step(dt);
}

window.film = {
  frames: Math.round(M.duration * FPS),
  fps: FPS,
  frame(i) { const dt = 1 / FPS; advance(i * dt, dt); return canvas.toDataURL('image/png'); },
};
window.filmReady = true;
