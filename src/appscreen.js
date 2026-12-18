// PLANETES アプリのコンパス画面を、アプリと同じ寸法・色・目盛りで描く（390×844 pt、iPhone の画面）。
// 数値は公開中のアプリ 3.2（下にタブのある画面）を、iPhone の上下の安全域（47・34 pt）つきで表示して測った。現在地は公開されている場所（中野キャンパス）の仮設定。
const W = 390, H = 844, D2R = Math.PI / 180, CY = 335.8, FACE = 352;   // CY：文字盤の中心の高さ、FACE：文字盤の直径
const sys = (w, px) => `${w} ${px}px system-ui, "Yu Gothic UI", sans-serif`;
const DEST = { bearing: 105, dist: '612.2 m' };

// 大きな数字：スマホの正面から目的地まで、時計回りに何度ずれているか
export function numberPlate(scale = 3) {
  const w = 280, h = 92, canvas = document.createElement('canvas'); canvas.width = w * scale; canvas.height = h * scale; const g = canvas.getContext('2d', { willReadFrequently: true }); let now = null;
  g.scale(scale, scale); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = sys(200, 78.4);
  const set = (rad) => {   // 数字が変わったときだけ描き直す
    const n = (((Math.round(rad / D2R * 10) % 3600) + 3600) % 3600 / 10).toFixed(1); if (n === now) return false; now = n;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillText(n, w / 2, h / 2); const x = w / 2 + g.measureText(n).width / 2; g.textAlign = 'left'; g.fillText('°', x, h / 2); g.textAlign = 'center'; return true;
  };
  return { canvas, w, h, y: 568, set };
}

// 下のタブ（コンパス／スポット／デバイス／設定）。コンパスを選んだ状態。形はアプリの index.html の絵、色は pages.css から
function drawTabs(g) {
  const x = 46, y = 764, w = 298, h = 56, cell = (w - 8) / 4, grad = (y0, y1, list) => { const r = g.createLinearGradient(0, y0, 0, y1); list.forEach(([p, c]) => r.addColorStop(p, c)); return r; };
  g.save();
  g.fillStyle = grad(y, y + h, [[0, '#242428'], [0.38, '#1b1b1e'], [0.66, '#18181b'], [1, '#1e1e22']]); g.beginPath(); g.roundRect(x, y, w, h, 28); g.fill();
  g.strokeStyle = grad(y, y + h, [[0, 'rgba(255,255,255,.3)'], [0.3, 'rgba(255,255,255,.1)'], [0.55, 'rgba(255,255,255,.05)'], [0.74, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,.21)']]); g.lineWidth = 1; g.beginPath(); g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 27.5); g.stroke();
  g.fillStyle = grad(y + 4, y + 52, [[0, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,.11)']]); g.beginPath(); g.roundRect(x + 4, y + 4, cell, 48, 24); g.fill();
  const icon = (n, size, fn) => { g.save(); g.translate(x + 4 + cell * (n + 0.5) - size / 2, y + h / 2 - size / 2); g.scale(size / 24, size / 24); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 1.8; g.lineCap = g.lineJoin = 'round'; fn(); g.restore(); };
  const dot = (cx, cy, r) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); };
  icon(0, 25, () => { dot(12, 12, 9.2); g.fill(); g.stroke(); const p = new Path2D('m16 8-2.4 5.6L8 16l2.4-5.6z'); g.fillStyle = g.strokeStyle = '#39393d'; g.lineWidth = 1; g.fill(p); g.stroke(p); });
  icon(1, 25, () => { g.stroke(new Path2D('M12 21.2s-7-6.2-7-11.4a7 7 0 0 1 14 0c0 5.2-7 11.4-7 11.4z')); dot(12, 9.8, 2.5); g.stroke(); });
  icon(2, 25, () => { g.stroke(new Path2D('M7.8 3h8.4L21 7.8v8.4L16.2 21H7.8L3 16.2V7.8z')); dot(12, 12, 5.4); g.stroke(); });
  icon(3, 27, () => { dot(12, 12, 12); g.fill(); g.clip(); g.fillStyle = '#8b8b92'; dot(12, 9.3, 4.9); g.fill(); g.fill(new Path2D('M3.2 23.5c.3-5 3.8-7.6 8.8-7.6s8.5 2.6 8.8 7.6V25H3.2z')); });
  g.restore();
}

export function createAppScreen(scale = 2) {
  const make = () => { const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; const g = c.getContext('2d'); g.scale(scale, scale); return [c, g]; };
  const [base, b] = make();

  // 動かないもの（一度だけ描く）
  b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
  b.fillStyle = '#0c0c0e'; b.beginPath(); b.roundRect(133, 11, 124, 36, 18); b.fill();
  b.fillStyle = '#fff'; b.textBaseline = 'middle'; b.textAlign = 'center'; b.font = sys(600, 17); b.fillText('9:41', 66, 31);
  for (let i = 0; i < 4; i++) { b.beginPath(); b.roundRect(296 + i * 5, 35 - 4 - i * 2.4, 3.4, 4 + i * 2.4, 1); b.fill(); }
  b.strokeStyle = 'rgba(255,255,255,.4)'; b.lineWidth = 1; b.beginPath(); b.roundRect(326.5, 24.5, 24, 12, 3.8); b.stroke();
  b.beginPath(); b.roundRect(328.5, 26.5, 20, 8, 2.2); b.fill(); b.fillStyle = 'rgba(255,255,255,.4)'; b.fillRect(352, 28.5, 1.4, 4);
  b.textAlign = 'center'; /* 目的地の名前はあとで setName が、大きな数字は numberPlate が描く */
  b.fillStyle = '#a1a1a8'; b.font = sys(400, 16); b.fillText(DEST.dist, 195, 131.5);
  b.fillStyle = '#fff'; b.fillText('35°42′25″ N   139°39′33″ E', 195, 628);
  b.font = sys(400, 16.8); b.fillText('中野区、東京都', 195, 655);
  b.fillStyle = '#a1a1a8'; b.font = sys(400, 15.2); b.fillText('高度 41 m', 195, 681);
  drawTabs(b);

  const setName = (name) => {
    b.fillStyle = '#000'; b.fillRect(40, 84, 310, 34); b.fillStyle = '#fff'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.font = sys(650, 22.08); b.fillText(name, 195, 102);
  };
  setName('目的地');

  // ---- 動くものは別々の絵にしておき、3D 側で板として動かす（毎コマ描き直さないので軽い） ----
  const K = FACE / 360;
  const piece = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const q = c.getContext('2d'); q.scale(scale, scale); q.translate(w / 2, h / 2); q.fillStyle = q.strokeStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; fn(q); return { canvas: c, w, h }; };
  const ring = piece(268, 268, (q) => {
    for (let a = 0; a < 360; a += 2) {
      const major = a % 30 === 0, s = Math.sin(a * D2R), c = -Math.cos(a * D2R), i = (major ? 114 : a % 10 === 0 ? 118 : 121) * K, o = 134 * K;
      q.lineWidth = (major ? 1.8 : 0.75) * K; q.beginPath(); q.moveTo(s * i, c * i); q.lineTo(s * o, c * o); q.stroke();
    }
  });
  const labels = [];
  for (let a = 0; a < 360; a += 30) labels.push({ at: a * D2R, r: 163 * K, ...piece(32, 18, (q) => { q.font = sys(400, 13 * K); q.fillText(String(a), 0, 0); }) });
  ['N', 'E', 'S', 'W'].forEach((t, i) => labels.push({ at: i * Math.PI / 2, r: 87 * K, ...piece(32, 32, (q) => { q.font = sys(400, 24 * K); q.fillText(t, 0, 0); }) }));
  const needle = piece(20, 18, (q) => { q.fillStyle = '#ff3b30'; q.beginPath(); q.moveTo(0, -5.8); q.lineTo(6.7, 5.8); q.lineTo(-6.7, 5.8); q.closePath(); q.fill(); });
  const disc = piece(76, 76, (q) => { q.fillStyle = '#1e1e1e'; q.beginPath(); q.arc(0, 0, 37, 0, 7); q.fill(); q.fillStyle = '#b0b0b0'; q.fillRect(-10.3, -0.5, 20.6, 1); q.fillRect(-0.5, -10.3, 1, 20.6); });
  const front = piece(130, FACE, (q) => { q.fillRect(-1.95, -173.9, 3.9, 62.3); q.fillStyle = '#888'; q.fillRect(-63.4, -0.5, 126.8, 1); q.fillRect(-0.5, -63.4, 1, 126.8); });
  return { base, setName, ring, labels, needle, disc, front, W, H, cy: CY, needleR: 139.9, bearing: DEST.bearing * D2R };
}
