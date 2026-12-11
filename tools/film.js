// 「行き先を探すコンパス」の回転映像：本体がゆっくり向きを変え、少し行き過ぎて戻り、迷ってから次の方向へ。
// 針（文字盤）は本体が回っても目的地の方向を指し続けようとして、少し遅れて追いかける。
import { createScene } from '../src/scene.js';

const q = new URLSearchParams(location.search);
const W = +q.get('w') || 1920, H = +q.get('h') || 1080, FPS = +q.get('fps') || 30;
const canvas = document.getElementById('c');
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';

const deg = (d) => (d * Math.PI) / 180;
// 本体の向きの目標（秒, 度）。ばねで追いかけるので、行き過ぎと戻りは自然に出る
const YAW = [[0, 0], [0.7, 38], [3.9, 30], [4.6, 6], [5.4, -27], [8.2, -20], [8.9, 0]];
// 目的地の方角（世界の向き, 度）。途中で一度「別の候補」を探し、最後に決める
const DEST = [[0, -20], [2.8, 15], [5.0, -10], [7.6, 0]];
const DURATION = 12;

const at = (keys, t) => { let v = keys[0][1]; for (const [k, x] of keys) if (t >= k) v = x; return v; };

const s3 = await createScene(canvas, { manual: true });
const { renderer } = s3;
renderer.setPixelRatio(1);
renderer.setClearColor(0xf5f5f7, 1);
s3.state.autoSeek = false;
s3.setMode('film');
s3.setView({ az: 0.62, el: 0.4, dist: 0.3, target: [0, 0.021, 0], shiftY: -0.02, idle: false });
// 最初の状態に落ち着かせる
for (let i = 0; i < 240; i++) s3.step(1 / 60);

// ばね（減衰比 0.55）
let yaw = 0, vel = 0;
const W0 = 3.4, Z = 0.55;
function advance(t, dt) {
  const target = deg(at(YAW, t));
  const sub = 8;
  for (let i = 0; i < sub; i++) {
    const h = dt / sub;
    const acc = W0 * W0 * (target - yaw) - 2 * Z * W0 * vel;
    vel += acc * h; yaw += vel * h;
  }
  s3.state.yaw = yaw;
  // 針は「目的地の方角 − 本体の向き」を指そうとする（scene 側の減衰で少し遅れる）
  s3.state.headingT = deg(at(DEST, t)) - yaw;
  // ごくゆっくり寄る
  const k = t / DURATION;
  s3.setView({ az: 0.62 - 0.05 * k, el: 0.4, dist: 0.3 - 0.015 * k, target: [0, 0.021, 0], shiftY: -0.02, idle: false });
  s3.step(dt);
}

window.film = {
  frames: Math.round(DURATION * FPS),
  fps: FPS,
  // i 番目のコマを描いて PNG（data URL）を返す
  frame(i) {
    const dt = 1 / FPS;
    advance(i * dt, dt);
    return canvas.toDataURL('image/png');
  },
};
window.filmReady = true;
