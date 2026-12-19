// 黒い Mark 1 の質感：画像生成から取り出した 色・凹凸・つや を、CAD の形に貼る（public/tex）。
// 素材の画像は _build/imagegen/motion/tex.py で作る。光り方と粒の大きさは 2026-12-20 に決定
import * as THREE from 'three';

// 貼る位置を計算する。面の向きで 上面・側面・角の面 に分け、1 枚の画像（2048 px）の別々の場所に割り当てる
const HALF = 0.03775, TOP = 0.0431, FLAT = 0.049883, CHAMFER = 0.018114, DIAL = 0.0584;
const cl = (x) => Math.min(1, Math.max(0, x));
export function addSkinUV(mesh, isDial) {
  const g = mesh.geometry; if (g.attributes.uv) return;
  const ps = g.attributes.position, ns = g.attributes.normal, ix = g.index, M = mesh.matrixWorld;
  const p = [0, 1, 2].map(() => new THREE.Vector3()), a = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
  const seen = new Map(), pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < ix.count; i += 3) {
    for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(ps, ix.getX(i + k)).applyMatrix4(M);
    n.subVectors(p[1], p[0]).cross(a.subVectors(p[2], p[0])).normalize();
    const side = isDial || Math.abs(n.y) > 0.6 ? 0 : 1 + (Math.round(Math.atan2(-n.z, n.x) / (Math.PI / 4)) + 8) % 8;   // 0 = 上面、1〜8 = 側面の向き
    for (let k = 0; k < 3; k++) {
      const v = ix.getX(i + k), id = v * 9 + side; let o = seen.get(id);
      if (o === undefined) {
        o = pos.length / 3; seen.set(id, o); q.copy(p[k]);
        pos.push(ps.getX(v), ps.getY(v), ps.getZ(v)); nor.push(ns.getX(v), ns.getY(v), ns.getZ(v));
        if (isDial) uv.push(0.5 + q.x / DIAL, 0.5 + q.z / DIAL);
        else if (!side) uv.push((148 + (q.x + HALF) / (2 * HALF) * 953) / 2048, (1110 - (HALF - q.z) / (2 * HALF) * 963) / 2048);
        else {
          const r = (side - 1) * Math.PI / 4, corner = (side - 1) % 2 === 1, t = cl(0.5 + (-q.x * Math.sin(r) - q.z * Math.cos(r)) / (corner ? CHAMFER : FLAT));
          uv.push((corner ? 1286 + t * 468 : 6 + t * 1242) / 2048, (1284 + (1 - cl(q.y / TOP)) * 732) / 2048);
        }
      }
      idx.push(o);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
}

export async function loadSkin(base, anisotropy) {
  const loader = new THREE.TextureLoader();
  const tex = async (name, color) => { const t = await loader.loadAsync(`${base}tex/${name}.webp`); t.flipY = false; t.anisotropy = anisotropy; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [bc, bh, dc, dh, dr] = await Promise.all([tex('body_col', true), tex('body_h'), tex('dial_col', true), tex('dial_h'), tex('dial_r')]);

  const body = new THREE.MeshPhysicalMaterial({ map: bc, bumpMap: bh, bumpScale: 1.6, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.42, envMapIntensity: 1.2 }); body.color.setRGB(0.95, 0.98, 1.04);
  // 上を向いた面は、明るい光を受けても灰色にならないように、暗く、つやも控えめにする
  body.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat up = smoothstep(0.6, 0.95, (vec4(normalize(vNormal), 0.0) * viewMatrix).y);\ndiffuseColor.rgb *= mix(1.15, 0.75, up); roughnessFactor = mix(roughnessFactor, 0.8, up);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(1.0, 0.75, up); material.clearcoat *= 1.0 - up;');
  };
  body.customProgramCacheKey = () => 'planetes-skin-body';

  const dial = new THREE.MeshPhysicalMaterial({ map: dc, bumpMap: dh, bumpScale: 1.2, roughnessMap: dr, roughness: 1, specularIntensity: 0.4, envMapIntensity: 0.32 }); dial.color.setRGB(0.95, 1, 1.07);
  // 実物と同じく、真上から見ると粒がほどよく光り、斜めから見ると黒く沈む。縁は枠の影で暗い
  dial.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
float nv = clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0);
diffuseColor.rgb *= mix(0.1, 0.42, smoothstep(0.5, 1.0, nv)) * mix(1.0, 0.3, smoothstep(0.41, 0.5, distance(vMapUv, vec2(0.5)))) * smoothstep(0.5, 0.95, (vec4(normalize(vNormal), 0.0) * viewMatrix).y);`);
  };
  dial.customProgramCacheKey = () => 'planetes-skin-dial';
  return { Shell: body, Base: body, Rotor: dial };
}

// 枠や筋を見せる斜めの光。新しい質感の場面だけで点ける（kit.js の render が切り替える）
export function makeSkinLight() {
  const l = new THREE.DirectionalLight(0xffffff, 0); l.position.set(-0.24, 0.42, -0.2); l.castShadow = true; l.userData.skin = true;
  l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0001; l.shadow.normalBias = 0.0003; l.shadow.radius = 3; l.shadow.autoUpdate = false;
  Object.assign(l.shadow.camera, { left: -0.07, right: 0.07, top: 0.07, bottom: -0.07, near: 0.1, far: 1 });
  return l;
}
