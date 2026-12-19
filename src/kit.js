// 簡易版（構図と動きの確認用）の土台。
// 1 つの WebGL で全部の場面を順に描き、各場面の 2D キャンバスへ写す（場面が増えても GPU の負担を抑える）
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makePLA, studioEnvironment } from './materials.js';
import { addSkinUV, loadSkin, makeSkinLight } from './skin.js';
import { createAppScreen, numberPlate } from './appscreen.js';
import { buildServo, buildAtom, buildBattery, screw } from './details.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (c, t, k, dt) => c + (t - c) * (1 - Math.exp(-k * dt));
export const angDamp = (c, t, k, dt) => c + Math.atan2(Math.sin(t - c), Math.cos(t - c)) * (1 - Math.exp(-k * dt));
export const lerp = (a, b, t) => a + (b - a) * t;

const WHITE_LIT = 0.72;
const SECTOR_X = 0.0196, RATIO = 18 / 60, MID = 0.0215;
// 分解：部品を本体の軸に沿って一列に並べる（m）。向きは本体ごと傾けて変える
export const LINE = { Shell: 0.205, Dial: 0.160, SectorP: 0.132, AtomLite: 0.104, Lid: 0.080, Servo: 0.052, Battery: 0.026, Base: 0 };
const LINE_MID = 0.098;
// 横に並べるとき用：文字盤をいちばん手前に出し、サーボが中板に隠れない間隔にする
export const WIDE = { Dial: 0.272, Shell: 0.213, SectorP: 0.143, AtomLite: 0.126, Lid: 0.106, Servo: 0.052, Battery: 0.024, Base: 0 };
const WIDE_MID = 0.133;

const BODY = {
  black: { color: 0x1c1d1d, envMapIntensity: 1.5, roughness: 0.6, coat: 0.45, topCoat: 0.08, sideCoat: 1.35, topDark: 0.6, topRough: 0.24 },
  white: { color: 0xf8f3e3, roughness: 0.95, coat: 0, topDark: 0.96, topRough: 0, hatch: 0.35, layer: 0.1, density: 0, gain: 1.68 },   // 実物の白い PLA（IMG_6644〜6648）：温かみのあるオフホワイト、つやなし
};
const DIAL = {
  black: { color: 0x070707, roughness: 0.75, plate: 1, density: 0, coat: 0.08, coatRoughness: 0.6, envMapIntensity: 0.32 },
  white: { color: 0xf8f3e3, roughness: 0.9, plate: 1, density: 0, gain: 1.56 },
};

export async function createKit({ maxDpr = 1.75 } = {}) {
  const gl = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer); scene.environmentIntensity = 1.8;
  const key = new THREE.DirectionalLight(0xfffaf2, 0.6); key.position.set(0.08, 0.5, 0.12); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0001; key.shadow.normalBias = 0.0003; key.shadow.radius = 2.5;
  Object.assign(key.shadow.camera, { left: -0.2, right: 0.2, top: 0.2, bottom: -0.2, near: 0.1, far: 1 });
  const rim = new THREE.DirectionalLight(0xf0f0f0, 0.7); rim.position.set(-0.3, 0.18, -0.35);
  scene.add(key, rim, new THREE.HemisphereLight(0x8a8a8a, 0x202020, 0.45));

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + 'models/mark1_r5.glb');
  gltf.scene.updateMatrixWorld(true);
  const src = {}; gltf.scene.children.forEach((o) => { src[o.name] = o; });
  // 針：文字盤（厚さ 1.5 mm）に開いた三角の穴の裏から貼った、赤い折り紙 1 枚。穴は埋めない（実物写真 IMG_2383・2358）
  const triangle = (() => {
    const s = new THREE.Shape(); s.moveTo(-3.4, 21.2); s.lineTo(3.4, 21.2); s.lineTo(0.62, 27.02); s.lineTo(-0.62, 27.02); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.scale(0.001, 0.001, 0.001); return g;
  })();
  const shade = new THREE.CircleGeometry(0.0299, 64).rotateX(-Math.PI / 2), shadeMat = new THREE.MeshBasicMaterial({ color: 0x070707 });
  const red = { color: 0xa03a24, roughness: 0.9, specularIntensity: 0.2, emissive: 0xff5a30, emissiveIntensity: 0.02 };

  // 同じ色の部品は素材を使い回す。1 台だけ薄くしたいとき（own）は専用の素材を作る
  const pool = new Map();
  const pla = (part, kind, color, tag) => {
    const id = `${part}|${color}|${tag}`;
    if (!pool.has(id)) {
      const m = makePLA({ ...(kind === 'dial' ? DIAL : BODY)[color], ring: part === 'Shell' ? 1 : 0, matteBelow: part === 'Shell' || part === 'Base' ? 8 : -1000 });
      m.color.multiplyScalar((kind === 'dial' ? DIAL : BODY)[color].gain ?? 1); m.userData.pla.uLocal.value.copy(src[part].matrixWorld); pool.set(id, m);
    }
    return pool.get(id);
  };

  // 黒の新しい質感（skin: true の本体だけ）。画像は後から読み、届いたら貼り替える
  const skin = { make: null, mats: new Map(), area: 0, units: [], light: makeSkinLight(), level: 1, on: false };
  const useSkin = () => {
    if (skin.on) return; skin.on = true; scene.add(skin.light);
    addSkinUV(src.Shell, false); addSkinUV(src.Base, false); addSkinUV(src.Rotor, true); addSkinUV(src.Lid, false, true); addSkinUV(src.Sector, false, true);
    loadSkin(import.meta.env.BASE_URL, renderer.capabilities.getMaxAnisotropy()).then((m) => { skin.make = m; skin.units.forEach((u) => u.setColors(u.body, u.dial)); }).catch(() => {});   // 読めなければ今までの質感のまま
  };

  const skinMat = (part, tag) => {   // 使い回しの本体は、外装・土台・中の部品で同じ素材
    const id = tag === 'shared' && part !== 'Rotor' ? 'Shell|shared' : `${part}|${tag}`;
    if (!skin.mats.has(id)) skin.mats.set(id, skin.make[part]());
    return skin.mats.get(id);
  };

  let uid = 0;
  // full: 中の部品まで入れる（分解用） / own: 部品ごとに薄くできる / lite: 大量に並べる用
  function makeUnit({ body = 'black', dial = 'black', full = false, own = false, lite = false, skin: skinned = false } = {}) {
    if (skinned) useSkin();
    const tag = own ? `u${++uid}` : 'shared';
    const root = new THREE.Group(), model = new THREE.Group(); root.add(model);
    const movers = {};
    const add = (name, obj) => { const g = new THREE.Group(); g.add(obj); model.add(g); movers[name] = g; return g; };
    const part = (name) => {
      const o = src[name].clone(); src[name].matrixWorld.decompose(o.position, o.quaternion, o.scale);
      o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o;
    };
    const meshes = { Shell: part('Shell'), Base: part('Base'), Rotor: part('Rotor') };
    add('Shell', meshes.Shell); add('Base', meshes.Base);
    const dialG = new THREE.Group(); dialG.add(meshes.Rotor); add('Dial', dialG);
    const dark = new THREE.Mesh(shade, shadeMat); dark.position.y = 0.0369; dialG.add(dark);   // 切れ込みの奥は、箱の中の影で暗い（上からだけ見える）
    const needle = new THREE.Mesh(triangle, new THREE.MeshPhysicalMaterial(red)); needle.position.y = 0.03708; needle.receiveShadow = true; dialG.add(needle);
    let sector = null;
    const std = (name, build) => add(name, build(new THREE.Box3().setFromObject(src[name])));
    if (!lite) std('Battery', buildBattery);
    if (full) {
      std('Servo', buildServo); std('AtomLite', buildAtom);
      meshes.Lid = part('Lid'); const lid = add('Lid', meshes.Lid);
      for (const [x, y] of [[29.6, 18], [29.6, -18], [-29.6, 18], [-29.6, -18]]) { const s = screw(); s.position.set(x / 1000, 0.0214, -y / 1000); lid.add(s); }
      meshes.Sector = part('Sector'); meshes.Sector.position.x -= SECTOR_X;
      sector = new THREE.Group(); sector.position.x = SECTOR_X; sector.add(meshes.Sector);
      const hub = screw(4.2, 1.4); hub.position.y = 0.0351; sector.add(hub); add('SectorP', sector);
    }
    if (own) for (const k in movers) movers[k].traverse((o) => { if (o.isMesh && o.material) o.material = o.material.clone(); });
    const unit = {
      root, movers, body, dial, heading: 0, fade: {},
      setColors(b, d) {
        const was = unit.fade; unit.body = b; unit.dial = d; unit.fade = {};
        meshes.Shell.material = pla('Shell', 'body', b, tag); meshes.Base.material = pla('Base', 'body', b, tag); meshes.Rotor.material = pla('Rotor', 'dial', d, tag);
        unit.skinned = !!(skinned && skin.make && b === 'black');
        if (skinned && skin.make && d === 'black') meshes.Rotor.material = skinMat('Rotor', tag);
        if (full) { meshes.Lid.material = pla('Lid', 'body', b, tag); meshes.Sector.material = pla('Sector', 'body', b, tag); }
        if (unit.skinned) for (const n of ['Shell', 'Base', 'Lid', 'Sector']) if (meshes[n]) meshes[n].material = skinMat(n, tag);
        if (unit.skinned && d === 'white') { const m = pla('Rotor', 'dial', d, tag + '|lit'); if (!m.userData.lit) { m.userData.lit = true; m.color.multiplyScalar(WHITE_LIT); } meshes.Rotor.material = m; }   // 光を足した分だけ暗くして、白は今までの見た目を保つ
        for (const n in was) unit.setFade(n, was[n]);   // 素材が替わっても、薄さはそのまま
      },
      setHeading(h) { unit.heading = h; dialG.rotation.y = h; if (sector) sector.rotation.y = -Math.atan2(Math.sin(h), Math.cos(h)) * RATIO; },
      // a: 0 = 組み立て済み、1 = 完全に分解
      // wide: 0 = 縦・斜め用の並び、1 = 横用の並び
      setExplode(a, wide = 0) { for (const k in movers) movers[k].position.y = lerp(LINE[k], WIDE[k], wide) * a; model.position.y = -lerp(MID, lerp(LINE_MID, WIDE_MID, wide) + MID, a); },
      // f: 1 = はっきり、0 = 見えない
      setFade(name, f) {
        const g = movers[name]; f = f > 0.99 ? 1 : f < 0.01 ? 0 : f;
        if (!g || unit.fade[name] === f) return;
        unit.fade[name] = f; g.visible = f > 0;
        g.traverse((o) => {
          if (!o.isMesh) return; const m = o.material; m.userData.op ??= m.opacity; m.userData.tr ??= m.transparent;
          const tr = m.userData.tr || f < 1; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
          m.opacity = m.userData.op * f; m.depthWrite = f > 0.6; o.castShadow = f > 0.6;
        });
      },
    };
    if (lite) root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });   // たくさん並べるとき用：影を計算しない
    unit.setColors(body, dial); unit.setExplode(0); unit.setHeading(0); if (skinned) skin.units.push(unit);
    return unit;
  }

  // 床の柔らかい影
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (let i = 0; i <= 12; i++) { const x = i / 12; r.addColorStop(x, `rgba(0,0,0,${(0.55 * (1 - smooth(0.3, 1, x)) ** 1.6).toFixed(3)})`); }
    g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  })();
  function makeShadow(size = 0.125) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = -1; return m;
  }

  // 角 1 点で立たせる。中心から最も遠い角を真下にすると、重心がその真上に来る
  function makeBalanced(u) {
    u.root.updateMatrixWorld(true);
    const inv = u.root.matrixWorld.clone().invert(), p = new THREE.Vector3(), far = new THREE.Vector3();
    for (const n of ['Shell', 'Base']) u.movers[n].traverse((o) => {
      if (!o.isMesh) return; const a = o.geometry.attributes.position, m = inv.clone().multiply(o.matrixWorld);
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m); if (p.y < 0 && p.lengthSq() > far.lengthSq()) far.copy(p); }
    });
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromUnitVectors(far.clone().normalize().negate(), up);
    // 文字盤が手前を向くように、縦の軸まわりに回しておく
    const face = up.clone().applyQuaternion(q), turn = new THREE.Quaternion().setFromAxisAngle(up, -Math.atan2(face.x, face.z) + 0.35);
    const pose = new THREE.Group(), root = new THREE.Group(), tilt = new THREE.Group(); pose.quaternion.copy(turn.multiply(q)); pose.position.y = far.length(); pose.add(u.root); tilt.add(pose);
    const sh = makeShadow(0.085), tip = makeShadow(0.02); sh.position.y = -0.0003; sh.material = sh.material.clone(); sh.material.opacity = 0.5; tip.position.y = -0.0002;
    root.add(tilt, sh, tip);
    return { root, unit: u, height: far.length() * 2,
      // こまのようには回さない。倒れそうで倒れない、ごく小さな揺れだけ
      sway(t) { tilt.rotation.z = 0.011 * Math.sin(t * 1.9) + 0.007 * Math.sin(t * 3.1 + 1); tilt.rotation.x = 0.008 * Math.sin(t * 1.4 + 2); u.setHeading(Math.PI - 0.3 + 0.05 * Math.sin(t * 1.9)); } };
  }

  // アプリの画面の絵は 1 回だけ作り、全部のスマホで使い回す
  let app = null;
  function loadApp() {
    const a = createAppScreen(3), tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const part = (o) => ({ ...o, geo: new THREE.PlaneGeometry(o.w, o.h), mat: new THREE.MeshBasicMaterial({ map: tex(o.canvas), transparent: true, depthWrite: false, toneMapped: false }) });
    const base = tex(a.base), name = () => { a.setName(document.documentElement.lang === 'en' ? 'Destination' : '目的地'); base.needsUpdate = true; }; name(); document.addEventListener('langchange', name);
    return { ...a, base, ring: part(a.ring), labels: a.labels.map(part), needle: part(a.needle), disc: part(a.disc), front: part(a.front) };
  }

  // スマホ（画面はアプリのメイン画面を再現）
  function makePhone() {
    const W = 0.0715, H = 0.1496, D = 0.0085;
    const rr = (w, h, r) => {
      const s = new THREE.Shape(), x = w / 2, y = h / 2, q = Math.PI / 2;
      s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -q, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, q);
      s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, q, 2 * q); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, 2 * q, 3 * q); return s;
    };
    const g = new THREE.Group();
    const geo = new THREE.ExtrudeGeometry(rr(W - 0.002, H - 0.002, 0.0105), { depth: D - 0.002, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 4, curveSegments: 24 });
    geo.translate(0, 0, -(D - 0.002) / 2);
    const shell = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x2b2b2e, metalness: 0.7, roughness: 0.35 })); shell.castShadow = true; g.add(shell);
    app ??= loadApp();
    const sg = new THREE.ShapeGeometry(rr(W - 0.0045, H - 0.0045, 0.009), 24);
    const p = sg.attributes.position, uv = sg.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (W - 0.0045) + 0.5, p.getY(i) / (H - 0.0045) + 0.5);
    const scr = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: app.base, toneMapped: false })); scr.position.z = D / 2 + 0.00012; g.add(scr);
    // ガラスの薄い映り込み
    const glass = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.5 }));
    glass.position.z = D / 2 + 0.0003; g.add(glass);
    glass.renderOrder = 9;
    // 画面の動く部分。1 pt を実物の大きさに合わせる
    const pt = (W - 0.0045) / app.W, dial = new THREE.Group(); dial.scale.setScalar(pt); dial.position.set(0, (app.H / 2 - app.cy) * pt, D / 2 + 0.00014); g.add(dial);
    const plate = (o, n) => { const m = new THREE.Mesh(o.geo, o.mat); m.renderOrder = n; m.position.z = n * 0.06; dial.add(m); return m; };
    const ring = plate(app.ring, 1), labels = app.labels.map((l) => Object.assign(plate(l, 2), { l })), tri = plate(app.needle, 3), disc = plate(app.disc, 4); plate(app.front, 5);
    const num = numberPlate(), nt = new THREE.CanvasTexture(num.canvas); nt.colorSpace = THREE.SRGBColorSpace; nt.anisotropy = 8;
    plate({ geo: new THREE.PlaneGeometry(num.w, num.h), mat: new THREE.MeshBasicMaterial({ map: nt, transparent: true, depthWrite: false, toneMapped: false }) }, 1).position.y = app.cy - num.y;
    // needle: 画面の上から時計回りに見た目的地の向き（rad）。level: 中央の丸のずれ（pt）
    const draw = (needle, level = [0, 0]) => {
      const rot = needle - app.bearing; ring.rotation.z = -rot; if (num.set(needle)) nt.needsUpdate = true;
      for (const m of labels) { m.position.x = Math.sin(m.l.at + rot) * m.l.r; m.position.y = Math.cos(m.l.at + rot) * m.l.r; }
      tri.position.x = Math.sin(needle) * app.needleR; tri.position.y = Math.cos(needle) * app.needleR; tri.rotation.z = -needle;
      disc.position.x = level[0]; disc.position.y = -level[1];
    };
    draw(0); return { root: g, draw, glass };
  }

  // ---- 場面 ----
  const views = [];
  const io = new IntersectionObserver((es) => es.forEach((e) => { const v = views.find((x) => x.canvas === e.target); if (v) v.on = e.isIntersecting; }), { rootMargin: '10%' });
  function addView({ canvas, fov = 28, update, init }) {
    const v = { canvas, ctx: canvas.getContext('2d'), group: new THREE.Group(), camera: new THREE.PerspectiveCamera(fov, 1, 0.005, 5), update, on: false, t: 0, paused: false };
    scene.add(v.group); v.group.visible = false;
    // 方位・高さ・距離で構える。x, y は画面上のずらし量（幅・高さに対する割合）
    v.look = (az, el, dist, { target = [0, 0, 0], x = 0, y = 0, roll = 0, minAspect = 1 } = {}) => {
      const c = v.camera, d = dist * Math.max(1, minAspect / c.aspect);
      c.position.set(target[0] + d * Math.cos(el) * Math.sin(az), target[1] + d * Math.sin(el), target[2] + d * Math.cos(el) * Math.cos(az));
      c.lookAt(...target); if (roll) c.rotateZ(roll);
      const w = v.canvas.width, h = v.canvas.height; c.setViewOffset(w, h, -x * w, -y * h, w, h);
    };
    views.push(v); init?.(v); io.observe(canvas); return v;
  }
  let W = 0, H = 0;
  function render(v, dt) {
    const dpr = Math.min(devicePixelRatio, maxDpr), w = Math.round(v.canvas.clientWidth * dpr), h = Math.round(v.canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (v.canvas.width !== w || v.canvas.height !== h) { v.canvas.width = w; v.canvas.height = h; }
    if (w > W || h > H) { W = Math.max(W, w); H = Math.max(H, h); renderer.setPixelRatio(1); renderer.setSize(W, H, false); }
    if (!v.paused) v.t += dt;
    v.camera.aspect = w / h;
    v.update(v, v.t, v.paused ? 0 : dt, dt);
    v.camera.updateProjectionMatrix();
    v.group.visible = true;
    if (skin.on) { const u = v.u ?? v.b?.unit, k = u?.skinned ? skin.level * (v.skinK ?? 1) : 0, area = v.skinArea ?? 0.07; skin.light.intensity = 1.5 * k; skin.light.shadow.needsUpdate = k > 0;
      if (k > 0 && area !== skin.area) { skin.area = area; const c = skin.light.shadow.camera; c.left = c.bottom = -area; c.right = c.top = area; c.updateProjectionMatrix(); }   // 影を計算する広さ（m）
      if (u?.skinned) { const s = skin.mats.get('Shell|shared'), r = skin.mats.get('Rotor|shared'); if (s) s.bumpScale = 1.6 * skin.level; if (r) r.bumpScale = 1.2 * skin.level; } }   // 暗転中は輪郭だけ見せる（後ろの灯りで凹凸が点々と光るのを防ぐ）
    renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.render(scene, v.camera);
    v.group.visible = false; v.after?.();
    v.ctx.clearRect(0, 0, w, h); v.ctx.drawImage(gl, 0, H - h, w, h, 0, 0, w, h); v.overlay?.(v, v.ctx, w, h);   // overlay: 寸法線など、絵の上に重ねる線
  }
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!document.hidden) for (const v of views) if (v.on) render(v, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return { skin, THREE, scene, renderer, makeUnit, makePhone, makeShadow, makeBalanced, addView, views, render };
}

// 指やマウスで回す（慣性つき）。home() で正面へ戻る
export function dragSpin(el, { onStart } = {}) {
  const s = { yaw: 0, pitch: 0, vy: 0, down: false, returning: false };
  let px = 0, py = 0;
  el.addEventListener('pointerdown', (e) => { s.down = true; s.returning = false; px = e.clientX; py = e.clientY; s.vy = 0; el.setPointerCapture(e.pointerId); onStart?.(); });
  el.addEventListener('pointermove', (e) => {
    if (!s.down) return; const dx = (e.clientX - px) * 0.009;
    s.yaw += dx; s.vy = dx * 45; s.pitch = clamp(s.pitch + (e.clientY - py) * 0.006, -1.5, 1.15); px = e.clientX; py = e.clientY;
  });
  const up = () => { s.down = false; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); s.returning = false; s.vy = d * 3; onStart?.(); } });
  s.home = () => { s.returning = true; s.vy = 0; };
  s.tick = (dt) => {
    if (s.down) return;
    if (s.returning) { s.yaw = damp(s.yaw, Math.round(s.yaw / (2 * Math.PI)) * 2 * Math.PI, 5, dt); s.pitch = damp(s.pitch, 0, 5, dt); }
    else { s.yaw += s.vy * dt; s.vy *= Math.exp(-2.6 * dt); }
  };
  return s;
}
