// 実物に寄せるための素材：黒い PLA（上面の斜めの筋・側面のかすかな積層・文字盤表の型押しの凹凸）と、撮影スタジオの照明環境。
// 2026-12-12 の白背景の実物写真に合わせた。
import * as THREE from 'three';

const GLSL_HEAD = /* glsl */`
uniform float uFlake; uniform float uDensity; uniform float uLayer; uniform float uHatch; uniform float uPlate; uniform float uRing; uniform float uTopCoat; uniform float uSideCoat; uniform float uTopDark; uniform float uTopRough; uniform float uMatteBelow; varying vec3 vPla; varying vec3 vPlaN;
float plaH13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 plaH33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
// 2D の値ノイズ（造形台の凹凸用）
float plaN2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = plaH13(vec3(i, 3.1)), b = plaH13(vec3(i + vec2(1, 0), 3.1)), c = plaH13(vec3(i + vec2(0, 1), 3.1)), d = plaH13(vec3(i + vec2(1, 1), 3.1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float plaBump(vec2 p){ return plaN2(p / 0.42) * 0.65 + plaN2(p / 0.19 + 7.3) * 0.35; }
`;

// 位置は「部品ごとの座標（mm）」なので、部品が動いても模様は表面に貼り付いたまま
const GLSL_PLA = /* glsl */`
{
  vec3 P = vPla;
  vec3 N = normalize(vPlaN);
  float horiz = smoothstep(0.75, 0.95, abs(N.y));        // 上面・下面
  float plate = uPlate * smoothstep(0.75, 0.95, N.y);    // 造形台に接していた面（文字盤の表）
  // 上面は黒く・つやを抑える（上を向く面だけ）
  float upF = smoothstep(0.75, 0.95, N.y) * (1.0 - plate);
  diffuseColor.rgb *= mix(1.0, uTopDark, upF);
  roughnessFactor += uTopRough * upF;
  // 側面：0.2 mm の積層の筋（実物はほとんど見えないので弱め）
  float ly = P.y / 0.2;
  float laa = 1.0 - smoothstep(0.3, 0.8, fwidth(ly));
  vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  normal = normalize(normal + upV * sin(ly * 6.2831853) * 0.24 * laa * uLayer * (1.0 - horiz));
  // 上面：45° の斜めの筋（0.42 mm 幅の吐出線）。画面上で細かすぎるときは、目に見える太さの筋に置き換えて消さない
  float hd = (P.x + P.z) / 1.41421356;
  float lv = max(0.0, log2(fwidth(hd / 0.42) * 3.2));
  float k = floor(lv), fr = fract(lv);
  float hw = mix(sin(hd / (0.42 * exp2(k)) * 6.2831853), sin(hd / (0.42 * exp2(k + 1.0)) * 6.2831853), fr);
  float hamp = uHatch * horiz * (1.0 - plate) * pow(0.62, lv);
  // 文字盤まわりの丸い縁（r 31.9 mm まで）は斜めの筋ではなく細かいギザギザなので、平らなつや消しにする
  hamp *= mix(1.0, smoothstep(31.6, 32.2, length(P.xz)), uRing);
  vec3 hV = normalize((viewMatrix * vec4(0.7071, 0.0, 0.7071, 0.0)).xyz);
  normal = normalize(normal + hV * hw * 0.17 * hamp);
  diffuseColor.rgb *= 1.0 + hw * 0.08 * hamp;
  roughnessFactor += hw * 0.04 * hamp;
  // 文字盤の表：造形台の型押しのつやのある凹凸。光がつぶつぶに反射する
  if (plate > 0.001) {
    vec2 q = P.xz; float e = 0.045;
    float h0 = plaBump(q), hx = plaBump(q + vec2(e, 0.0)), hz = plaBump(q + vec2(0.0, e));
    float pfw = fwidth(q.x / 0.19) + fwidth(q.y / 0.19);
    float paa = 1.0 - smoothstep(0.5, 1.8, pfw);
    vec3 gL = vec3(-(hx - h0) / e, 0.0, -(hz - h0) / e) * 0.07;
    normal = normalize(normal + (viewMatrix * vec4(gL, 0.0)).xyz * paa * plate);
    roughnessFactor = mix(roughnessFactor, mix(0.82, 0.62 + (1.0 - h0) * 0.2, paa), plate);
    diffuseColor.rgb *= mix(1.0, 0.85 + h0 * 0.2, plate);
    // 遠くからでも見える、凹凸の頂点のきらめき（粒ごとに向きがばらばら）
    vec3 sc = vec3(floor(q / 0.36), 5.0);
    float sp = step(0.9, plaH13(sc)) * plate;
    float sfw = fwidth(q.x / 0.36) + fwidth(q.y / 0.36);
    sp *= mix(0.4, 0.06, smoothstep(0.8, 3.0, sfw));
    vec3 sn = normalize(plaH33(sc) * 2.0 - 1.0); sn.y = abs(sn.y) * 1.6;
    vec3 snV = normalize((viewMatrix * vec4(normalize(sn), 0.0)).xyz);
    normal = normalize(mix(normal, snV, 0.75 * sp));
    roughnessFactor = mix(roughnessFactor, 0.32, sp);
  }
  // 造形面の細かいザラつき
  vec3 g = plaH33(floor(P / 0.09)) - 0.5;
  float gfw = fwidth(P.x / 0.09) + fwidth(P.y / 0.09) + fwidth(P.z / 0.09);
  normal = normalize(normal + (viewMatrix * vec4(g, 0.0)).xyz * 0.12 * (1.0 - plate) * (1.0 - smoothstep(0.8, 2.4, gfw)));
  // ごくまばらな光る粒
  vec3 c = floor(P / uFlake);
  float flake = step(1.0 - uDensity, plaH13(c + 17.0));
  float ffw = fwidth(P.x / uFlake) + fwidth(P.y / uFlake) + fwidth(P.z / uFlake);
  flake *= mix(1.0, 0.03, smoothstep(0.5, 1.6, ffw)) * (1.0 - plate);
  vec3 fnV = normalize((viewMatrix * vec4(normalize(plaH33(c) * 2.0 - 1.0), 0.0)).xyz);
  if (dot(fnV, normal) < 0.0) fnV = -fnV;
  normal = normalize(mix(normal, fnV, 0.8 * flake));
  roughnessFactor = mix(roughnessFactor, 0.14, flake);
  metalnessFactor = mix(metalnessFactor, 1.0, flake);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.46), flake);
}
`;

// 面の向きで表面のつやを変える：上を向く面は控えめ、側面は少し強め
const GLSL_COAT = /* glsl */`
{ vec3 Nn = normalize(vPlaN);
  float upC = smoothstep(0.75, 0.95, Nn.y) * (1.0 - uPlate);
  // 下側の縁の出っ張り（上や斜め上を向いた段・面取り）だけ、光り方を抑える。平らな側面はそのまま
  float edgeF = smoothstep(0.15, 0.35, Nn.y) * (1.0 - smoothstep(uMatteBelow - 1.5, uMatteBelow + 1.5, vPla.y));
#ifdef USE_CLEARCOAT
  material.clearcoat = clamp(material.clearcoat * mix(uSideCoat, uTopCoat, upC) * (1.0 - edgeF), 0.0, 1.0);
#endif
  material.specularColor *= mix(1.0, 0.35, edgeF);
  material.roughness = mix(material.roughness, max(material.roughness, 0.85), edgeF); }
`;

export function makePLA({ color, roughness = 0.62, flake = 0.17, density = 0.012, layer = 0.35, hatch = 1, plate = 0, ring = 0, coat = 0, coatRoughness = 0.42, topCoat = 1, sideCoat = 1, topDark = 1, topRough = 0.08, matteBelow = -1000, envMapIntensity = 1 }) {
  // coat：PLA の表面のうっすらした光沢（マットな地の上に、ぼんやり広がるつや）
  const m = new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, envMapIntensity, clearcoat: coat, clearcoatRoughness: coatRoughness });
  const u = {
    uLocal: { value: new THREE.Matrix4() },
    uFlake: { value: flake }, uDensity: { value: density }, uLayer: { value: layer }, uHatch: { value: hatch }, uPlate: { value: plate }, uRing: { value: ring }, uTopCoat: { value: topCoat }, uSideCoat: { value: sideCoat }, uTopDark: { value: topDark }, uTopRough: { value: topRough }, uMatteBelow: { value: matteBelow },
  };
  m.userData.pla = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uLocal;\nvarying vec3 vPla;\nvarying vec3 vPlaN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPla = (uLocal * vec4(position, 1.0)).xyz * 1000.0;\nvPlaN = mat3(uLocal) * objectNormal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_HEAD)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + GLSL_PLA)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + GLSL_COAT);
  };
  m.customProgramCacheKey = () => 'planetes-pla';
  return m;
}

// 製品写真のスタジオ：真っ暗な部屋に、上の大きなソフトボックスと左右の細長いライト
export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x2a2a2a);   // 明るい部屋：黒い樹脂に柔らかい灰色が映る（色味なし）
  const panel = (w, h, power, pos, color = 0xffffff) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.set(...pos); p.lookAt(0, 0, 0); s.add(p);
  };
  panel(5, 5, 0.9, [0, 7, 0.5]);                 // 真上のソフトボックス
  panel(1.2, 7, 5.5, [6, 1.5, 2.5], 0xfffaf4);    // 右手前の細長いライト
  panel(6, 3, 1.7, [0, 0.6, 7]);                 // 正面の大きな弱い面光源（側面を見せる）
  panel(6, 3, 1.2, [-7, 0.4, 3]);                // 左手前の弱い面光源
  panel(1.0, 7, 3.2, [-6, 1.2, -2], 0xf4f4f4);    // 左奥の細長いライト
  panel(7, 1.0, 1.6, [0, 2.5, -6.5]);            // 奥の横長ライト（輪郭を出す）
  panel(14, 14, 0.06, [0, -6, 0]);               // 床からのわずかな照り返し
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  return tex;
}
