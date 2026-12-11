// 実物に寄せるための素材：ラメ入りの黒い PLA（積層の筋・細かいザラつき・きらめく粒）と、撮影スタジオの照明環境。
import * as THREE from 'three';

const GLSL_HEAD = /* glsl */`
uniform float uFlake; uniform float uDensity; uniform float uLayer; varying vec3 vPla;
float plaH13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 plaH33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
`;

// 位置は「部品ごとの座標（mm）」なので、部品が動いても模様は表面に貼り付いたまま
const GLSL_PLA = /* glsl */`
{
  vec3 P = vPla;
  // 0.2 mm の積層の筋（細かすぎて画面でちらつくときは消す）
  float ly = P.y / 0.2;
  float laa = 1.0 - smoothstep(0.3, 0.8, fwidth(ly));
  vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  normal = normalize(normal + upV * sin(ly * 6.2831853) * 0.24 * laa * uLayer);
  // 造形面の細かいザラつき
  vec3 g = plaH33(floor(P / 0.09)) - 0.5;
  float gfw = fwidth(P.x / 0.09) + fwidth(P.y / 0.09) + fwidth(P.z / 0.09);
  normal = normalize(normal + (viewMatrix * vec4(g, 0.0)).xyz * 0.14 * (1.0 - smoothstep(0.8, 2.4, gfw)));
  // ラメの粒：向きがばらばらの小さな金属片
  vec3 c = floor(P / uFlake);
  float flake = step(1.0 - uDensity, plaH13(c + 17.0));
  float ffw = fwidth(P.x / uFlake) + fwidth(P.y / uFlake) + fwidth(P.z / uFlake);
  flake *= mix(1.0, 0.03, smoothstep(0.5, 1.6, ffw));
  vec3 fnV = normalize((viewMatrix * vec4(normalize(plaH33(c) * 2.0 - 1.0), 0.0)).xyz);
  if (dot(fnV, normal) < 0.0) fnV = -fnV;
  normal = normalize(mix(normal, fnV, 0.8 * flake));
  roughnessFactor = mix(roughnessFactor, 0.14, flake);
  metalnessFactor = mix(metalnessFactor, 1.0, flake);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.46), flake);
}
`;

export function makePLA({ color, roughness = 0.62, flake = 0.17, density = 0.04, layer = 1, envMapIntensity = 1 }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, envMapIntensity });
  const u = {
    uLocal: { value: new THREE.Matrix4() },
    uFlake: { value: flake }, uDensity: { value: density }, uLayer: { value: layer },
  };
  m.userData.pla = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uLocal;\nvarying vec3 vPla;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPla = (uLocal * vec4(position, 1.0)).xyz * 1000.0;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_HEAD)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + GLSL_PLA);
  };
  m.customProgramCacheKey = () => 'planetes-pla';
  return m;
}

// 製品写真のスタジオ：真っ暗な部屋に、上の大きなソフトボックスと左右の細長いライト
export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x1e1e21);   // 明るい部屋：黒い樹脂に柔らかい灰色が映る
  const panel = (w, h, power, pos, color = 0xffffff) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.set(...pos); p.lookAt(0, 0, 0); s.add(p);
  };
  panel(5, 5, 0.9, [0, 7, 0.5]);                 // 真上のソフトボックス
  panel(1.2, 7, 5.5, [6, 1.5, 2.5], 0xfff4e6);    // 右手前の細長いライト（暖色）
  panel(1.0, 7, 3.2, [-6, 1.2, -2], 0xdbe6ff);    // 左奥の細長いライト（寒色）
  panel(7, 1.0, 1.6, [0, 2.5, -6.5]);            // 奥の横長ライト（輪郭を出す）
  panel(14, 14, 0.06, [0, -6, 0]);               // 床からのわずかな照り返し
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  return tex;
}
