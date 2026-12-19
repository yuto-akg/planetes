// 黒い Mark 1 の質感：画像生成から取り出した 色・凹凸・つや を、CAD の形に貼る（public/tex）。
// 素材の画像は _build/imagegen/motion/tex.py で作る。光り方と粒の大きさは 2026-12-20 に決定
import * as THREE from 'three';

// 貼る位置を計算する。面の向きで 上面・側面・角の面 に分け、1 枚の画像（2048 px）の別々の場所に割り当てる
const HALF = 0.03775, TOP = 0.0431, FLAT = 0.049883, CHAMFER = 0.018114, DIAL = 0.0584;
const PLAIN = [0.0398, 0.0294];   // 無地のところに繰り返す模様の大きさ（m）。側面の画像の中央を使う
const cl = (x) => Math.min(1, Math.max(0, x));
// 枠や縁の絵は、箱の外側だけに貼る。内側・裏・中の部品（plain）は、無地の模様を繰り返す
export function addSkinUV(mesh, isDial, plain = false) {
  const g = mesh.geometry; if (g.attributes.uv) return;
  const ps = g.attributes.position, ns = g.attributes.normal, ix = g.index, M = mesh.matrixWorld;
  const p = [0, 1, 2].map(() => new THREE.Vector3()), a = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
  const seen = new Map(), pos = [], nor = [], uv = [], up = [], flat = [], idx = [], c = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(M);
  for (let i = 0; i < ix.count; i += 3) {
    for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(ps, ix.getX(i + k)).applyMatrix4(M);
    n.subVectors(p[1], p[0]).cross(a.subVectors(p[2], p[0])).normalize();
    const side = isDial || Math.abs(n.y) > 0.6 ? 0 : 1 + (Math.round(Math.atan2(-n.z, n.x) / (Math.PI / 4)) + 8) % 8;   // 0 = 上面、1〜8 = 側面の向き
    c.copy(p[0]).add(p[1]).add(p[2]).divideScalar(3); const out = side % 2 ? HALF : (HALF + FLAT / 2) / Math.SQRT2;
    const pl = !isDial && (plain || (side ? c.x * n.x + c.z * n.z < out * 0.92 : n.y < 0 || c.y < TOP - 0.004)) ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      const v = ix.getX(i + k), id = v * 18 + side * 2 + pl; let o = seen.get(id);
      if (o === undefined) {
        o = pos.length / 3; seen.set(id, o); q.copy(p[k]);
        pos.push(ps.getX(v), ps.getY(v), ps.getZ(v)); flat.push(pl); nor.push(ns.getX(v), ns.getY(v), ns.getZ(v)); up.push(q.fromBufferAttribute(ns, v).applyMatrix3(N).normalize().y); q.copy(p[k]);
        if (isDial) uv.push(0.5 + q.x / DIAL, 0.5 + q.z / DIAL);
        else if (pl) { const r = (side - 1) * Math.PI / 4; uv.push((side ? -q.x * Math.sin(r) - q.z * Math.cos(r) : (q.x - q.z) / Math.SQRT2) / PLAIN[0], (side ? -q.y : (q.x + q.z) / Math.SQRT2) / PLAIN[1]); }
        else if (!side) uv.push((148 + (q.x + HALF) / (2 * HALF) * 953) / 2048, (1110 - (HALF - q.z) / (2 * HALF) * 963) / 2048);
        else {
          const r = (side - 1) * Math.PI / 4, corner = (side - 1) % 2 === 1, t = cl(0.5 + (-q.x * Math.sin(r) - q.z * Math.cos(r)) / (corner ? CHAMFER : FLAT));
          uv.push((corner ? 1286 + t * 468 : 6 + t * 1242) / 2048, (1284 + (1 - cl(q.y / TOP)) * 732) / 2048);
        }
      }
      idx.push(o);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinPlain', new THREE.Float32BufferAttribute(flat, 1)); g.setAttribute('skinUp', new THREE.Float32BufferAttribute(up, 1)); g.setIndex(idx);
}

export async function loadSkin(base, anisotropy) {
  const loader = new THREE.TextureLoader();
  const tex = async (name, color) => { const t = await loader.loadAsync(`${base}tex/${name}.webp`); t.flipY = false; t.anisotropy = anisotropy; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [bc, bh, dc, dh, dr] = await Promise.all([tex('body_col', true), tex('body_h'), tex('dial_col', true), tex('dial_h'), tex('dial_r')]);
  return { Shell: () => makeBody(bc, bh), Base: () => makeBody(bc, bh), Lid: () => makeBody(bc, bh), Sector: () => makeBody(bc, bh), Rotor: () => makeDial(dc, dh, dr) };
}

// 素材は、画像を共有したまま何個でも作れる（部品ごとに薄くする場面では、1 台ずつ別の素材がいる）
function makeBody(bc, bh) {
  const body = new THREE.MeshPhysicalMaterial({ map: bc, bumpMap: bh, bumpScale: 1.6, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.42, envMapIntensity: 1.2 }); body.color.setRGB(0.95, 0.98, 1.04);
  // 上を向いた面と、箱の上面（傾けていても）は、明るい光を受けても灰色にならないように、暗く、つやも控えめにする
  body.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float skinPlain; attribute float skinUp; varying float vSkinPlain; varying float vSkinUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkinPlain = skinPlain; vSkinUp = skinUp;');
    const at = (chunk, name) => THREE.ShaderChunk[chunk].replaceAll(name, 'skinUv()');
    s.fragmentShader = s.fragmentShader
      .replace('#include <bumpmap_pars_fragment>', `varying float vSkinPlain; varying float vSkinUp;
vec2 skinUv() { return vSkinPlain > 0.5 ? mix(vec2(130.0, 1400.0), vec2(1120.0, 1900.0), abs(mod(vMapUv + 1.0, 2.0) - 1.0)) / 2048.0 : vMapUv; }
` + at('bumpmap_pars_fragment', 'vBumpMapUv'))
      .replace('#include <map_fragment>', at('map_fragment', 'vMapUv'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat up = smoothstep(0.6, 0.95, max(vSkinUp, (vec4(normalize(vNormal), 0.0) * viewMatrix).y));\ndiffuseColor.rgb *= mix(1.15, 0.75, up); roughnessFactor = mix(roughnessFactor, 0.8, up);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(1.0, 0.75, up); material.clearcoat *= 1.0 - up;');
  };
  body.customProgramCacheKey = () => 'planetes-skin-body'; return body;
}

function makeDial(dc, dh, dr) {
  const dial = new THREE.MeshPhysicalMaterial({ map: dc, bumpMap: dh, bumpScale: 1.2, roughnessMap: dr, roughness: 1, specularIntensity: 0.4, envMapIntensity: 0.32 }); dial.color.setRGB(0.95, 1, 1.07);
  // 実物と同じく、真上から見ると粒がほどよく光り、斜めから見ると黒く沈む。縁は枠の影で暗い。表か側面かは部品の向き（skinUp）で見分ける（横に倒しても表は表）
  dial.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float skinUp; varying float vSkinUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkinUp = skinUp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSkinUp;').replace('#include <map_fragment>', `#include <map_fragment>
float nv = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0);
diffuseColor.rgb *= mix(0.1, 0.42, smoothstep(0.5, 1.0, nv)) * mix(1.0, 0.3, smoothstep(0.41, 0.5, distance(vMapUv, vec2(0.5)))) * smoothstep(0.5, 0.95, vSkinUp);`);
  };
  dial.customProgramCacheKey = () => 'planetes-skin-dial'; return dial;
}

// 枠や筋を見せる斜めの光。新しい質感の場面だけで点ける（kit.js の render が切り替える）
export function makeSkinLight() {
  const l = new THREE.DirectionalLight(0xffffff, 0); l.position.set(-0.24, 0.42, -0.2); l.castShadow = true; l.userData.skin = true;
  l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0001; l.shadow.normalBias = 0.0003; l.shadow.radius = 3; l.shadow.autoUpdate = false;
  Object.assign(l.shadow.camera, { left: -0.07, right: 0.07, top: 0.07, bottom: -0.07, near: 0.1, far: 1 });
  return l;
}
