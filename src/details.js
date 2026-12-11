// STL のない市販部品（サーボ・ATOM Lite・電池ボックス）と、ネジ・ケーブルをコードで作る。
// 寸法は mark1_r5_params.py のレイアウト（mm, CAD z-up）を glTF 座標 (x, z, -y) に直したもの。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mm = (v) => v / 1000;

// ---- 共通の素材 ----
const M = {
  steel: () => new THREE.MeshPhysicalMaterial({ color: 0xd9dce0, metalness: 1, roughness: 0.26 }),
  recess: () => new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: 0.8, roughness: 0.6 }),
  // SG92R：透けて見える紺色の樹脂（中の歯車とモーターがうっすら見える）
  servoShell: () => new THREE.MeshPhysicalMaterial({
    color: 0x3552e8, metalness: 0, roughness: 0.18, transmission: 0.9, thickness: 0.005, ior: 1.5,
    attenuationColor: new THREE.Color(0x0c1f8f), attenuationDistance: 0.009, clearcoat: 0.6, clearcoatRoughness: 0.15,
    specularIntensity: 1,
  }),
  gear: () => new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.45 }),
  whitePlastic: () => new THREE.MeshPhysicalMaterial({ color: 0xf1efe9, roughness: 0.42, clearcoat: 0.2 }),
  motor: () => new THREE.MeshStandardMaterial({ color: 0xbfc3c8, metalness: 1, roughness: 0.32 }),
  pcb: () => new THREE.MeshStandardMaterial({ color: 0x0e5b34, roughness: 0.5 }),
  sticker: (map, tint = 0xb0b0b0) => new THREE.MeshPhysicalMaterial({ map, color: tint, roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.5 }),
  atomGrey: () => new THREE.MeshPhysicalMaterial({ color: 0x5c5e63, roughness: 0.5, clearcoat: 0.12 }),
  blackPlastic: () => new THREE.MeshPhysicalMaterial({ color: 0x111113, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  abs: () => new THREE.MeshPhysicalMaterial({ color: 0x0f0f11, roughness: 0.48, clearcoat: 0.18 }),
  wire: (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

// ---- ネジ（なべ頭・十字穴） M2 ----
export function screw(headD = 3.8, headH = 1.3) {
  const g = new THREE.Group();
  const r = mm(headD / 2), h = mm(headH);
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0)];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; pts.push(new THREE.Vector2(r * Math.cos(a), h * 0.35 + h * 0.65 * Math.sin(a))); }
  g.add(mesh(new THREE.LatheGeometry(pts, 32), M.steel()));
  const rec = M.recess();
  const bar = new THREE.BoxGeometry(r * 1.25, h * 0.5, r * 0.26);
  const a = mesh(bar, rec, 0, h * 0.86, 0); const b = mesh(bar, rec, 0, h * 0.86, 0); b.rotation.y = Math.PI / 2;
  g.add(a, b);
  return g;
}

// ---- SG92R ----
function servoLabel() {
  // 実物（2026-12-12 撮影）：えんじ色の地にクリーム色の文字と枠、中央の黒い帯に SG92R
  return canvasTex(1024, 724, (g, w, h) => {
    const cream = '#efe3c6';
    g.fillStyle = '#5a2544'; g.fillRect(0, 0, w, h);
    g.strokeStyle = cream; g.lineWidth = 7; g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = cream; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 128px Arial, "Helvetica Neue", sans-serif'; g.fillText('Tower Pro', w / 2, 158);
    g.fillStyle = '#0b0b0c'; g.fillRect(40, 268, w - 80, 180);
    g.strokeStyle = cream; g.lineWidth = 6; g.strokeRect(58, 284, w - 116, 148);
    g.fillStyle = cream; g.font = '700 132px Arial, "Helvetica Neue", sans-serif'; g.fillText('SG92R', w / 2, 362);
    g.fillRect(40, 466, w - 80, 6);
    g.font = '700 116px Arial, "Helvetica Neue", sans-serif'; g.fillText('Micro servo', w / 2, 586);
  });
}

export function buildServo(bb) {
  // レイアウト（glTF, mm）：本体 x 13.6–25.6 / z −17.5–4.5、耳 y 17.6–19.6・z −22.5–9.5、出力軸 (19.6, z 0)
  const zb = bb.min.y * 1000, top = 24.3, tip = Math.max(31.3, bb.max.y * 1000);
  const cx = 19.6, cz = -6.5, cy = (zb + top) / 2;
  const g = new THREE.Group(); g.position.set(mm(cx), mm(cy), mm(cz));
  const P = (x, y, z) => [mm(x - cx), mm(y - cy), mm(z - cz)];
  const shell = M.servoShell();

  // 本体（下ぶた・本体・上ぶたの三段。合わせ目に細い溝）
  const bodyH = top - zb;
  g.add(mesh(new RoundedBoxGeometry(mm(12), mm(bodyH), mm(22), 3, mm(0.7)), shell, ...P(cx, cy, cz)));
  const seam = new THREE.MeshStandardMaterial({ color: 0x081560, roughness: 0.4 });
  for (const y of [zb + 3.2, 21.8]) g.add(mesh(new THREE.BoxGeometry(mm(12.06), mm(0.18), mm(22.06)), seam, ...P(cx, y, cz)));

  // 耳（固定穴 2 つ）
  const s = new THREE.Shape();
  const L = 32, W = 12, rr = 1.2;
  s.moveTo(-L / 2 + rr, -W / 2); s.lineTo(L / 2 - rr, -W / 2); s.quadraticCurveTo(L / 2, -W / 2, L / 2, -W / 2 + rr);
  s.lineTo(L / 2, W / 2 - rr); s.quadraticCurveTo(L / 2, W / 2, L / 2 - rr, W / 2); s.lineTo(-L / 2 + rr, W / 2);
  s.quadraticCurveTo(-L / 2, W / 2, -L / 2, W / 2 - rr); s.lineTo(-L / 2, -W / 2 + rr); s.quadraticCurveTo(-L / 2, -W / 2, -L / 2 + rr, -W / 2);
  for (const u of [13.75, -13.75]) { const hole = new THREE.Path(); hole.absarc(u, 0, 1.05, 0, Math.PI * 2, true); s.holes.push(hole); }
  const earGeo = new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false, curveSegments: 16 });
  earGeo.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)); // (u,v,w) → (v,w,u)
  earGeo.scale(0.001, 0.001, 0.001);
  g.add(mesh(earGeo, shell, ...P(cx, 17.6, -6.5)));

  // 出力軸まわり：大きな丸い台座と、隣の小さなふくらみ、黒いスプライン軸
  g.add(mesh(new THREE.CylinderGeometry(mm(5.6), mm(5.8), mm(4.3), 48), shell, ...P(cx, top + 2.15, 0)));
  g.add(mesh(new THREE.CylinderGeometry(mm(2.9), mm(3.0), mm(2.4), 32), shell, ...P(cx, top + 1.2, -5.6)));
  const spline = new THREE.CylinderGeometry(mm(2.4), mm(2.4), mm(tip - top - 4.3), 22);
  g.add(mesh(spline, M.gear(), ...P(cx, top + 4.3 + (tip - top - 4.3) / 2, 0)));

  // 中身（透けて見える）：モーター、黒い歯車、基板
  g.add(mesh(new THREE.CylinderGeometry(mm(4.4), mm(4.4), mm(12), 32), M.motor(), ...P(cx, zb + 9, -12.2)));
  const gm = M.gear();
  [[4.6, 20.4, -2.5], [3.2, 21.6, -8.5], [2.4, 22.8, -4.2], [5.0, 23.2, 0]].forEach(([r, y, z]) => {
    const geo = new THREE.CylinderGeometry(mm(r), mm(r), mm(0.9), Math.max(14, Math.round(r * 8)));
    g.add(mesh(geo, gm, ...P(cx, y, z)));
  });
  g.add(mesh(new THREE.BoxGeometry(mm(9.5), mm(0.8), mm(9)), M.pcb(), ...P(cx, zb + 1.6, -3)));

  // 側面のシール（両面）
  const lab = M.sticker(servoLabel(), 0xc8c8c8);
  const labGeo = new THREE.PlaneGeometry(mm(17), mm(Math.min(12.5, 17.6 - zb - 4.6)));
  const ly = (zb + 3.4 + 17.4) / 2;
  const a = mesh(labGeo, lab, ...P(25.62, ly, cz)); a.rotation.y = Math.PI / 2;
  const b = mesh(labGeo, lab, ...P(13.58, ly, cz)); b.rotation.y = -Math.PI / 2;
  g.add(a, b);

  // ケーブルの付け根
  g.add(mesh(new THREE.BoxGeometry(mm(4.2), mm(2.2), mm(2.2)), shell, ...P(cx, 20.6, -18.4)));

  // 耳ネジ 2 本
  for (const z of [7.25, -20.25]) { const sc = screw(); sc.position.set(...P(cx, 19.6, z)); g.add(sc); }
  return g;
}

// ---- ATOM Lite ----
function atomLabel() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#76787d'; g.fillRect(0, 0, w, h);
    const x0 = 150, y0 = 70, lw = w - 300, lh = 720;
    g.fillStyle = '#fbfbf8'; g.fillRect(x0, y0, lw, lh);
    g.fillStyle = '#111'; g.font = '700 150px "Instrument Sans Variable", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ATOM', w / 2, y0 + 110);
    g.fillStyle = '#e8322b'; g.fillRect(x0, y0 + 200, lw, 92);
    g.fillStyle = '#fff'; g.font = '700 72px "Instrument Sans Variable", Arial, sans-serif'; g.fillText('LITE', w / 2, y0 + 248);
    g.textAlign = 'left'; g.fillStyle = '#d6322c'; g.font = '600 46px Arial, sans-serif'; g.fillText('ESP32', x0 + 110, y0 + 350); g.fillText('PICO', x0 + 110, y0 + 400);
    g.fillStyle = '#1d5fd8'; g.fillText('BPS', x0 + 330, y0 + 350);
    g.fillStyle = '#222'; g.font = '600 50px Arial, sans-serif'; g.fillText('Neo=G27', x0 + 70, y0 + 480); g.fillText('Btn=G39', x0 + 70, y0 + 545);
    g.fillStyle = '#e9c31b'; g.beginPath(); g.arc(x0 + 470, y0 + 620, 22, 0, Math.PI * 2); g.fill();
    // 両脇のピン番号
    g.font = '600 34px Arial, sans-serif';
    ['3V3', 'G22', 'G19', 'G23', 'G33'].forEach((t, i) => { g.fillStyle = '#111'; g.fillRect(x0 - 10, y0 + 330 + i * 78, 62, 66); g.fillStyle = '#fff'; g.fillText(t, x0 - 6, y0 + 366 + i * 78); });
    ['G21', 'G25', '5V', 'GND'].forEach((t, i) => { g.fillStyle = '#111'; g.fillRect(x0 + lw - 52, y0 + 330 + i * 78, 62, 66); g.fillStyle = '#fff'; g.fillText(t, x0 + lw - 48, y0 + 366 + i * 78); });
  });
}

export function buildAtom(bb) {
  const x0 = -29.03, x1 = -4.97, z0 = 22.0, z1 = 31.55, cx = (x0 + x1) / 2, cy = (z0 + z1) / 2;
  const g = new THREE.Group(); g.position.set(mm(cx), mm(cy), 0);
  const P = (x, y, z) => [mm(x - cx), mm(y - cy), mm(z)];
  g.add(mesh(new RoundedBoxGeometry(mm(24.06), mm(z1 - z0), mm(24.06), 4, mm(1.8)), M.atomGrey(), ...P(cx, cy, 0)));
  const top = mesh(new THREE.PlaneGeometry(mm(23.2), mm(23.2)), M.sticker(atomLabel()), ...P(cx, z1 + 0.02, 0));
  top.rotation.x = -Math.PI / 2; top.rotation.z = -Math.PI / 2;  // 文字が外装の窓側から読める向き
  g.add(top);
  // サーボのコネクター（黒・3 ピン）と、反対側の白い Grove コネクター
  g.add(mesh(new RoundedBoxGeometry(mm(5), mm(4), mm(8.6), 2, mm(0.5)), M.blackPlastic(), ...P(x1 - 2.4, z1 + 2, 4)));
  const pin = M.steel();
  for (const z of [1.5, 4, 6.5]) g.add(mesh(new THREE.BoxGeometry(mm(1.6), mm(0.3), mm(1.2)), pin, ...P(x1 - 2.6, z1 + 4.05, z)));
  // Grove（白・4 ピン）の差し込み口：中板の配線側（−z）の面
  g.add(mesh(new RoundedBoxGeometry(mm(8.4), mm(3.4), mm(3.2), 2, mm(0.4)), M.whitePlastic(), ...P(-17, z0 + 3.2, -12.9)));
  return g;
}

// ---- 電池ボックス（単 3 × 3、4.5 V） ----
export function buildBattery(bb) {
  const c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
  const g = new THREE.Group(); g.position.copy(c);
  const abs = M.abs();
  g.add(mesh(new RoundedBoxGeometry(sz.x, sz.y, sz.z, 3, mm(1.4)), abs));
  const seam = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.8 });
  g.add(mesh(new THREE.BoxGeometry(sz.x + mm(0.06), mm(0.25), sz.z + mm(0.06)), seam, 0, sz.y / 2 - mm(3.2), 0));
  const sc = screw(4.2, 1.2); sc.position.set(0, sz.y / 2, 0); g.add(sc);
  return g;
}

// ---- 配線（2026-12-12 の写真に合わせる） ----
// 並んだ電線の束：中心線 path（mm）に沿って colors を横に並べる
function bundle(path, colors, { r = 0.48, gap = 1.0 } = {}) {
  const g = new THREE.Group();
  const base = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(mm(x), mm(y), mm(z))), false, 'centripetal');
  const up = new THREE.Vector3(0, 1, 0);
  colors.forEach((col, i) => {
    const k = i - (colors.length - 1) / 2;
    const pts = base.getSpacedPoints(80).map((p, j, arr) => {
      const t = base.getTangentAt(j / (arr.length - 1));
      const side = new THREE.Vector3().crossVectors(t, up);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      return p.clone().addScaledVector(side.normalize(), mm(gap) * k);
    });
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, mm(r), 10, false), M.wire(col)));
  });
  return g;
}

export function buildCables() {
  const g = new THREE.Group(); g.name = 'Cables';
  // サーボ → ATOM Lite の黒い 3 ピン（茶・赤・橙）
  g.add(bundle([
    [19.6, 21.0, -18.6], [19.4, 22.4, -23.0], [14, 22.7, -26.5], [4, 22.7, -26], [0.5, 23.2, -18],
    [0.5, 26, -6], [-1.0, 31.5, 1.5], [-4.6, 33.6, 4],
  ], [0x5b2c12, 0xc8201f, 0xf2891d]));
  // ATOM Lite の Grove → 白い 4 ピンの中継コネクター（白・黄・赤・黒）
  g.add(bundle([
    [-17, 25.4, -14.6], [-17, 26.4, -18.5], [-16, 28.6, -22], [-13.5, 27.4, -23.6], [-12, 25.2, -23.9],
  ], [0xf2f0ea, 0xf1c40f, 0xc8201f, 0x151515], { r: 0.45, gap: 0.95 }));
  const housing = mesh(new RoundedBoxGeometry(mm(10.2), mm(4.6), mm(5.2), 2, mm(0.5)), M.whitePlastic(), mm(-12), mm(24.4), mm(-26.6));
  g.add(housing);
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(mm(1.1), mm(0.25), mm(3.4)), M.steel(), mm(-12 + (i - 1.5) * 2.0), mm(26.75), mm(-26.4)));
  // 中継コネクター → 電池ボックス（赤・黒）。中板の端の切り欠きから下へ
  g.add(bundle([
    [-12, 24.2, -29.0], [-9, 23.4, -31.2], [0, 22.6, -32.6], [7, 21.4, -33.2], [9, 18.0, -33.0], [9, 15.0, -32.6],
  ], [0xc8201f, 0x151515], { r: 0.5, gap: 1.05 }));
  return g;
}
