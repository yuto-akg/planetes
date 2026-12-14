// PLANETES アプリのメイン画面を、アプリと同じ寸法・色・目盛りで描く（390×844 pt、iPhone の画面）。
// 数値は PLANETES_Apps_Nav3 の style.css・interface.js から写した。現在地は公開されている場所（中野キャンパス）の仮設定。
const W = 390, H = 844, TOP = 31, D2R = Math.PI / 180;   // TOP: iPhone の上の安全域ぶん下げる
const sys = (w, px) => `${w} ${px}px system-ui, "Yu Gothic UI", sans-serif`;
const DEST = { bearing: 105, dist: '612.2 m' };

// 大きな数字：スマホの正面から目的地まで、時計回りに何度ずれているか
export function numberPlate(scale = 3) {
  const w = 240, h = 84, canvas = document.createElement('canvas'); canvas.width = w * scale; canvas.height = h * scale; const g = canvas.getContext('2d', { willReadFrequently: true }); let now = null;
  g.scale(scale, scale); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = sys(200, 66.3);
  const set = (rad) => {   // 数字が変わったときだけ描き直す
    const n = (((Math.round(rad / D2R * 10) % 3600) + 3600) % 3600 / 10).toFixed(1); if (n === now) return false; now = n;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillText(n, w / 2, h / 2); const x = w / 2 + g.measureText(n).width / 2; g.textAlign = 'left'; g.fillText('°', x, h / 2); g.textAlign = 'center'; return true;
  };
  return { canvas, w, h, y: 538, set };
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
  b.translate(0, TOP); b.fillStyle = '#fff';
  b.textAlign = 'left'; b.font = sys(700, 14.08); b.letterSpacing = '3.1px'; b.fillText('PLANETES', 24, 39); b.letterSpacing = '0px';
  b.strokeStyle = '#fff'; b.lineWidth = 1.4; b.lineCap = 'round'; b.save(); b.translate(334, 27); b.scale(22 / 24, 22 / 24);
  for (const [x, y, u, v] of [[3, 7, 21, 7], [3, 17, 21, 17], [8, 4, 8, 10], [16, 14, 16, 20]]) { b.beginPath(); b.moveTo(x, y); b.lineTo(u, v); b.stroke(); } b.restore();
  b.textAlign = 'center'; b.font = sys(650, 17.6); /* 目的地の名前は、あとで setName が入れる */
  /* 大きな数字は、スマホの向きで変わるので numberPlate が描く */
  b.font = sys(400, 16); b.fillText('35°42′25″ N   139°39′33″ E', 195, 596);
  b.font = sys(400, 16.8); b.fillText('中野区、東京都', 195, 623);
  b.font = sys(400, 15.2); const w1 = b.measureText(DEST.dist).width; b.font = sys(400, 13.6); const w2 = b.measureText('球面距離').width, x0 = 195 - (w1 + w2 + 5) / 2;
  b.textAlign = 'left'; b.font = sys(400, 15.2); b.fillText(DEST.dist, x0, 650); b.fillStyle = '#a1a1a8'; b.font = sys(400, 13.6); b.fillText('球面距離', x0 + w1 + 5, 650);

  const setName = (name) => {
    b.fillStyle = '#000'; b.fillRect(90, 88, 210, 32); b.fillStyle = '#fff'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.font = sys(650, 17.6); b.fillText(name, 186, 104);
    const x = 186 + b.measureText(name).width / 2 + 9; b.strokeStyle = '#a1a1a8'; b.lineWidth = 1.5; b.lineCap = 'butt'; b.beginPath(); b.moveTo(x, 101); b.lineTo(x + 5, 106); b.lineTo(x + 10, 101); b.stroke();
  };
  setName('目的地');

  // ---- 動くものは別々の絵にしておき、3D 側で板として動かす（毎コマ描き直さないので軽い） ----
  const K = 342 / 360;
  const piece = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const q = c.getContext('2d'); q.scale(scale, scale); q.translate(w / 2, h / 2); q.fillStyle = q.strokeStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; fn(q); return { canvas: c, w, h }; };
  const ring = piece(262, 262, (q) => {
    for (let a = 0; a < 360; a += 2) {
      const major = a % 30 === 0, s = Math.sin(a * D2R), c = -Math.cos(a * D2R), i = (major ? 114 : a % 10 === 0 ? 118 : 121) * K, o = 134 * K;
      q.lineWidth = (major ? 1.8 : 0.75) * K; q.beginPath(); q.moveTo(s * i, c * i); q.lineTo(s * o, c * o); q.stroke();
    }
  });
  const labels = [];
  for (let a = 0; a < 360; a += 30) labels.push({ at: a * D2R, r: 163 * K, ...piece(32, 18, (q) => { q.font = sys(400, 13 * K); q.fillText(String(a), 0, 0); }) });
  ['N', 'E', 'S', 'W'].forEach((t, i) => labels.push({ at: i * Math.PI / 2, r: 87 * K, ...piece(32, 32, (q) => { q.font = sys(400, 24 * K); q.fillText(t, 0, 0); }) }));
  const needle = piece(20, 18, (q) => { q.fillStyle = '#ff3b30'; q.beginPath(); q.moveTo(0, -5.65); q.lineTo(6.5, 5.65); q.lineTo(-6.5, 5.65); q.closePath(); q.fill(); });
  const disc = piece(76, 76, (q) => { q.fillStyle = '#1e1e1e'; q.beginPath(); q.arc(0, 0, 36, 0, 7); q.fill(); q.fillStyle = '#b0b0b0'; q.fillRect(-10, -0.5, 20, 1); q.fillRect(-0.5, -10, 1, 20); });
  const front = piece(130, 342, (q) => { q.fillRect(-1.9, -169, 3.8, 60.5); q.fillStyle = '#888'; q.fillRect(-61.5, -0.5, 123, 1); q.fillRect(-0.5, -61.5, 1, 123); });
  return { base, setName, ring, labels, needle, disc, front, W, H, cy: TOP + 319, top: TOP, needleR: 136, bearing: DEST.bearing * D2R };
}
