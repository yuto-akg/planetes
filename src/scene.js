// PLANETES Mark 1 r5 — real CAD parts (STL from Fusion) assembled in Blender, shown with three.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makePLA, studioEnvironment } from './materials.js';
import { buildServo, buildAtom, buildBattery, buildCables, screw } from './details.js';

const SECTOR_AXIS_X = 0.0196;           // 扇形歯車の軸（文字盤中心から +X 19.6 mm）
const RATIO = 18 / 60;                   // 文字盤 1 回転 = 扇形歯車 0.3 回転

// 分解したときの移動量（m、Y が上）。実物の組み立て順に上から外れる
const EXPLODE = {
  Shell:    { v: [0, 0.165, 0],      at: 0.00 },
  Dial:     { v: [0, 0.092, 0],      at: 0.18 },
  SectorP:  { v: [0, 0.05, 0],       at: 0.32 },
  AtomLite: { v: [-0.006, 0.040, 0], at: 0.46 },
  Lid:      { v: [0, 0.020, 0],      at: 0.46 },
  Servo:    { v: [0.040, 0.006, 0],  at: 0.60 },
  Battery:  { v: [-0.050, -0.002, 0], at: 0.72 },
  Base:     { v: [0, 0, 0],          at: 1.0 },
};
// 印刷部品はすべて黒 PLA（2026-12-12 の実物写真に合わせた）。
// 上面は 45° の斜めの筋、側面はほぼ平ら。文字盤の表は造形台の型押しでつやのある細かい凹凸
const PLA = {
  Shell:  { color: 0x121212, roughness: 0.6, ring: 1, coat: 0.45, topCoat: 0.08, sideCoat: 1.35, topDark: 0.6, topRough: 0.24, matteBelow: 8.0 },
  Rotor:  { color: 0x070707, roughness: 0.75, plate: 1, density: 0, coat: 0.08, coatRoughness: 0.6, envMapIntensity: 0.32 },
  // 土台・中板・扇形歯車も外装と同じ質感にそろえる（2026-12-12）
  Base:   { color: 0x121212, roughness: 0.6, coat: 0.45, topCoat: 0.08, sideCoat: 1.35, topDark: 0.6, topRough: 0.24, matteBelow: 8.0 },
  Lid:    { color: 0x121212, roughness: 0.6, coat: 0.45, topCoat: 0.08, sideCoat: 1.35, topDark: 0.6, topRough: 0.24 },
  Sector: { color: 0x080808, roughness: 0.75, plate: 1, density: 0, coat: 0.1, coatRoughness: 0.6, envMapIntensity: 0.35, topCoat: 0.08, sideCoat: 1.35 },
};
// 針：文字盤の三角の穴を下から埋める赤い三角（頂点が外周側）
const NEEDLE = { color: 0xff5a45, roughness: 0.6, emissive: 0xff2a1a, emissiveIntensity: 0.12 };

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const angDamp = (cur, target, k, dt) => {
  let d = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2;
  return cur + d * (1 - Math.exp(-k * dt));
};

// manual: 自動で描画せず、step(dt) で 1 コマずつ進める（映像の書き出し用）
export async function createScene(canvas, { reduced = false, manual = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 1.8;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.005, 5);

  // 光：右上の暖かいキーライト、後ろからの冷たい縁取り、下からの弱い補助
  const key = new THREE.DirectionalLight(0xfff1df, 0.55); key.position.set(0.08, 0.5, 0.12);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -0.12, right: 0.12, top: 0.12, bottom: -0.12, near: 0.2, far: 0.8 });
  // 深さ 1 mm の凹パネルや枠の段差にも細い影が落ちるよう、偏りを小さくする
  key.shadow.bias = -0.00008; key.shadow.normalBias = 0.00015; key.shadow.radius = 2.5;
  const rim = new THREE.DirectionalLight(0xf0f0f0, 0.7); rim.position.set(-0.3, 0.18, -0.35);
  const rim2 = new THREE.DirectionalLight(0xc6a06e, 0.45); rim2.position.set(0.35, 0.05, -0.3);
  scene.add(key, rim, rim2, new THREE.HemisphereLight(0x8a8a8a, 0x202020, 0.45));


  // 明るい背景の上に置くので、床に柔らかい接地の影を落とす
  // 製品写真のような、本体の真下に落ちる柔らかい影（ぼかした円を床に敷く）
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.28)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = -0.0003; m.renderOrder = -1; scene.add(m); return m;
  })();
  const composer = null, ao = null;

  // ---- model ----
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(import.meta.env.BASE_URL + 'models/mark1_r5.glb');
  const model = gltf.scene;
  scene.add(model);
  const parts = {};
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (PLA[o.name]) o.material = makePLA(PLA[o.name]);
    else if (o.name === 'Needle') o.material = new THREE.MeshPhysicalMaterial(NEEDLE);
    else o.material = o.material.clone();
  });
  model.children.forEach((o) => { parts[o.name] = o; });

  // 文字盤と針は同じ回転軸、扇形歯車は自分の軸で回る
  const dial = new THREE.Group(); dial.name = 'Dial'; model.add(dial);
  dial.attach(parts.Rotor); parts.Needle.removeFromParent();
  {
    // 文字盤の三角の穴（底辺 r=22 mm・幅 4.8、頂点 r=27 mm の外周側）に下から差し込んだ赤い樹脂。表面は文字盤とほぼ同じ高さ
    const tri = new THREE.Shape(); tri.moveTo(-2.33, 22.05); tri.lineTo(2.33, 22.05); tri.lineTo(0, 26.9); tri.closePath();
    const geo = new THREE.ExtrudeGeometry(tri, { depth: 1.5, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); geo.scale(0.001, 0.001, 0.001);
    const needle = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial(NEEDLE));
    needle.name = 'Needle'; needle.position.y = 0.0386 - 0.0015 - 0.00003; needle.castShadow = true; dial.add(needle); parts.Needle = needle;
  }
  const sectorP = new THREE.Group(); sectorP.name = 'SectorP'; sectorP.position.set(SECTOR_AXIS_X, 0, 0); model.add(sectorP);
  sectorP.attach(parts.Sector);

  // ラメの模様を各部品の表面に固定する（部品の座標で模様を決める）
  model.updateMatrixWorld(true);
  model.traverse((o) => { if (o.isMesh && o.material.userData.pla) { o.updateMatrix(); o.material.userData.pla.uLocal.value.copy(o.matrix); } });

  // 市販部品は寸法どおりの詳しいモデルに置き換える
  const replace = (name, build) => {
    const old = parts[name]; const bb = new THREE.Box3().setFromObject(old);
    const g = build(bb); g.name = name; model.add(g); old.removeFromParent(); return g;
  };
  const servo = replace('Servo', buildServo), atom = replace('AtomLite', buildAtom), battery = replace('Battery', buildBattery);

  // 中板（蓋）を留める M2 ネジ 4 本、扇形歯車の中央ネジ
  const lid = new THREE.Group(); lid.name = 'LidG'; model.add(lid); lid.attach(parts.Lid);
  for (const [x, y] of [[29.6, 18], [29.6, -18], [-29.6, 18], [-29.6, -18]]) {
    const sc = screw(); sc.position.set(x / 1000, 0.0214, -y / 1000); lid.add(sc);
  }
  const hub = screw(4.2, 1.4); hub.position.set(0, 0.0351, 0); sectorP.add(hub);
  const cables = buildCables(); model.add(cables);
  const cableMats = []; cables.traverse((o) => o.isMesh && cableMats.push(o.material));
  let cableFade = 1;

  const movers = { Shell: parts.Shell, Dial: dial, SectorP: sectorP, AtomLite: atom, Lid: lid, Servo: servo, Battery: battery, Base: parts.Base };
  const rest = {}; for (const k in movers) rest[k] = movers[k].position.clone();
  const materialsOf = (obj) => { const m = []; obj.traverse((o) => o.isMesh && m.push(o.material)); return m; };
  const mats = {}; for (const k in movers) mats[k] = materialsOf(movers[k]);
  // 不透明のときは transparent を外す（透けるサーボの奥に部品が映るように）
  const setFade = (m, f) => {
    m.opacity = f; m.depthWrite = f > 0.6;
    const tr = f < 0.995; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
  };

  // ---- state ----
  const state = {
    explode: 0, explodeT: 0,
    heading: 0, headingT: 0,
    az: 0.62, el: 0.42, dist: 0.36, target: new THREE.Vector3(0, 0.022, 0),
    azT: 0.62, elT: 0.42, distT: 0.36, targetT: new THREE.Vector3(0, 0.022, 0),
    shiftX: 0, shiftXT: 0, shiftY: 0, shiftYT: 0,
    focus: null, dragging: false, userAz: 0, userEl: 0,
    mode: 'hero', active: true, idleAz: true, yaw: 0, autoSeek: true,
  };
  const fade = {}; for (const k in movers) fade[k] = 1;

  // 針は「目的地」を探すように、ときどき新しい方位へ向きを変える
  let nextSeek = 1.2;
  const seek = () => { state.headingT = state.heading + (Math.random() * 2 - 1) * Math.PI * (0.35 + Math.random() * 0.6); };

  function setSize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  setSize(); window.addEventListener('resize', setSize);

  // ---- drag to orbit (teardown only) ----
  let px = 0, py = 0;
  canvas.addEventListener('pointerdown', (e) => { if (state.mode !== 'teardown') return; state.dragging = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    state.userAz -= (e.clientX - px) * 0.008; state.userEl = Math.min(0.9, Math.max(-0.25, state.userEl + (e.clientY - py) * 0.006));
    px = e.clientX; py = e.clientY;
  });
  const end = () => { state.dragging = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  // ---- per-frame ----
  const clock = new THREE.Timer();
  const tmp = new THREE.Vector3();
  let simT = 0;
  function frame() {
    clock.update(); tick(Math.min(clock.getDelta(), 0.05), clock.getElapsed());
    requestAnimationFrame(frame);
  }
  function tick(dt, t) {
    model.rotation.y = state.yaw;
    if (state.active) {
      if (state.autoSeek && (state.mode === 'hero' || state.mode === 'teardown')) {
        nextSeek -= dt; if (nextSeek <= 0) { seek(); nextSeek = 2.6 + Math.random() * 2; }
      }
      state.heading = reduced ? state.headingT : angDamp(state.heading, state.headingT, 2.2, dt);
      dial.rotation.y = state.heading;
      sectorP.rotation.y = -state.heading * RATIO;

      state.explode = reduced ? state.explodeT : damp(state.explode, state.explodeT, 6, dt);
      for (const k in movers) {
        const ex = EXPLODE[k];
        let amt = smooth(ex.at * 0.6, ex.at * 0.6 + 0.4, state.explode);
        if (state.focus && state.focus !== 'all') amt = k === state.focus ? 1 : 0;
        movers[k].position.copy(rest[k]).addScaledVector(tmp.fromArray(ex.v), amt);
        const want = !state.focus || state.focus === 'all' || state.focus === k ? 1 : 0.05;
        fade[k] = damp(fade[k], want, 7, dt);
        mats[k].forEach((m) => setFade(m, fade[k]));
      }
      cableFade = damp(cableFade, state.focus ? 0 : 1 - smooth(0.2, 0.27, state.explode), 8, dt);
      cables.visible = cableFade > 0.01;
      cableMats.forEach((m) => setFade(m, cableFade));
      if (ao) ao.enabled = !state.focus || state.focus === 'all';

      const idle = state.idleAz && !reduced ? Math.sin(t * 0.18) * 0.35 : 0;
      state.az = damp(state.az, state.azT + idle + state.userAz, 3, dt);
      state.el = damp(state.el, state.elT + state.userEl, 3, dt);
      const fit = Math.max(1, 0.95 / camera.aspect);   // 縦長の画面ではモデルが収まるよう引く
      state.dist = damp(state.dist, state.distT * fit, 3, dt);
      state.target.lerp(state.targetT, 1 - Math.exp(-3 * dt));
      state.shiftX = damp(state.shiftX, state.shiftXT, 4, dt);
      state.shiftY = damp(state.shiftY, state.shiftYT, 4, dt);
      camera.position.set(
        state.target.x + state.dist * Math.cos(state.el) * Math.sin(state.az),
        state.target.y + state.dist * Math.sin(state.el),
        state.target.z + state.dist * Math.cos(state.el) * Math.cos(state.az));
      camera.lookAt(state.target);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      camera.setViewOffset(w, h, -state.shiftX * w, -state.shiftY * h, w, h);
      if (composer) composer.render(dt); else renderer.render(scene, camera);
    }
  }
  if (!manual) requestAnimationFrame(frame);

  // ---- public API ----
  const PART_TARGET = {
    Shell: [0, 0.19, 0], Dial: [0, 0.13, 0], SectorP: [SECTOR_AXIS_X, 0.085, 0], AtomLite: [-0.017, 0.067, 0],
    Servo: [0.06, 0.02, 0], Battery: [-0.056, 0.008, 0],
  };
  return {
    state,
    setActive(v) { state.active = v; if (v) clock.update(); },
    setMode(mode) { state.mode = mode; if (mode !== 'teardown') { state.focus = null; state.userAz = 0; state.userEl = 0; } },
    setView({ az, el, dist, target, shiftX = 0, shiftY = 0, idle = true }) {
      if (az !== undefined) state.azT = az; if (el !== undefined) state.elT = el; if (dist !== undefined) state.distT = dist;
      if (target) state.targetT.fromArray(target);
      state.shiftXT = shiftX; state.shiftYT = shiftY; state.idleAz = idle;
    },
    setExplode(v) { state.explodeT = v; },
    focus(name) {
      const key = { Rotor: 'Dial', Sector: 'SectorP' }[name] || name;
      state.focus = key;
      if (key === 'all') { state.explodeT = 1; this.setView({ az: 0.7, el: 0.32, dist: 0.74, target: [0, 0.085, 0], shiftX: innerWidth > 900 ? -0.07 : 0, shiftY: 0.12, idle: false }); return; }
      state.explodeT = 0;
      const tg = PART_TARGET[key] || [0, 0.03, 0];
      this.setView({ az: 0.75, el: 0.5, dist: key === 'Shell' ? 0.32 : 0.24, target: tg, shiftX: innerWidth > 900 ? -0.07 : 0, shiftY: 0.06, idle: false });
    },
    step(dt) { simT += dt; tick(dt, simT); },
    renderer,
    snapshot() { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
  };
}
