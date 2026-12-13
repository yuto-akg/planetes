// オープニングの見比べの土台：背景の光と文字を描くシェーダー、集まる星
import * as T from 'three';
import { A_X, CUT, TRI } from './logo-a.js';

export const INK = 0.114, WHITE = 0.961;
export const TW = 2048, TH = 512, TEXT_W = 1640;

// 文字の絵：くっきり・少しぼけ・ぼけ・大ぼけを RGBA に入れ、ピントを連続で変えられるようにする
// style：'plain' = 今の文字、'fill' = A の中を赤い三角に、'open' = A の横棒をなくして赤い三角を置く
export async function makeWord(style = 'plain') {
  await document.fonts.load('600 200px "Instrument Sans Variable"');
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d', { willReadFrequently: true });
  const font = (s) => { g.font = `600 ${s}px "Instrument Sans Variable", sans-serif`; if ('letterSpacing' in g) g.letterSpacing = `${-0.02 * s}px`; };
  font(200); const em = 200 * TEXT_W / g.measureText('PLANETES').width; font(em);
  const m = g.measureText('PLANETES'); g.fillStyle = '#fff';
  g.fillText('PLANETES', (TW - TEXT_W) / 2, TH / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const x0 = (TW - TEXT_W) / 2 + A_X * em, y0 = TH / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;   // A の左下
  if (style === 'open') { g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (const [x, y] of CUT) g.lineTo(x0 + x * em, y0 - y * em); g.fill(); }
  const tri = TRI[style]?.map(([x, y]) => [(x0 + x * em) / TW - 0.5, (TH / 2 - y0 + y * em) / TW]) ?? null;   // 文字の幅を 1 とした座標
  const px = g.getImageData(0, 0, TW, TH).data, n = TW * TH, src = new Float32Array(n);
  for (let i = 0; i < n; i++) src[i] = px[i * 4 + 3];
  // 1 方向のならし。lines 本の列を、長さ len、間隔 step でたどる
  const box = (a, r, step, len, lines, jump) => {
    const o = new Float32Array(n), k = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const b = l * jump; let s = 0; for (let i = 0; i <= r; i++) s += a[b + i * step];
      for (let i = 0; i < len; i++) { o[b + i * step] = s * k; if (i + r + 1 < len) s += a[b + (i + r + 1) * step]; if (i - r >= 0) s -= a[b + (i - r) * step]; }
    }
    return o;
  };
  const blur = (r) => { let a = src; for (let i = 0; i < 3; i++) { a = box(a, r, 1, TW, TH, TW); a = box(a, r, TW, TH, TW, 1); } return a; };
  const b = [src, blur(6), blur(18), blur(44)], out = new Uint8Array(n * 4);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const i = y * TW + x, j = ((TH - 1 - y) * TW + x) * 4; for (let k = 0; k < 4; k++) out[j + k] = b[k][i]; }
  const tex = new T.DataTexture(out, TW, TH, T.RGBAFormat);
  tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, tri, sharp: src, cap: m.actualBoundingBoxAscent / TEXT_W };
}

// 座標は「画面の高さ = 1、中央が 0、上が +」
const HEAD = /* glsl */`
precision highp float; uniform vec2 uRes; uniform float uT, uAmb, uEnd, uInk, uBlur, uWrap, uI1, uI2, uLen, uVeil; uniform int uMode;
uniform vec4 uWord, uL1, uL2, uDot; uniform vec2 uTA, uTB; uniform float uTri, uTriG; uniform sampler2D uTex;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
// 光：芯はなめらか、すそは長く（強い光のにじみ）
float glow(vec2 q, vec4 l){ vec2 d = (q - l.xy) / max(l.zw, vec2(1e-4)); float r = dot(d, d); return exp(-r * 1.6) + .22 / (1. + r * 3.) * exp(-r * .12); }
// A の赤い三角（左右対称。uTA = 頂点、uTB = 右下の角）。内側が負の距離
float triD(vec2 q){ vec2 p = (q - uWord.xy) / uWord.z; p.x = abs(p.x - uTA.x); vec2 e = uTB - uTA; e.x = uTB.x - uTA.x; vec2 n = normalize(vec2(-e.y, e.x)); return max(dot(p - vec2(0., uTA.y), n), uTB.y - p.y) * uWord.z; }
const vec3 RED = vec3(1., .318, .27);
float dither(){ return (h12(gl_FragCoord.xy + fract(uT) * 61.) - .5) * 2.2 / 255.; }   // 暗いところの段差を消す
`;
const BACK = /* glsl */`
float word(vec2 q, float b){
  vec2 uv = (q - uWord.xy) / vec2(uWord.z, uWord.z * ${(TH / TW).toFixed(4)}) + .5;
  vec4 s = texture2D(uTex, uv); if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  return b < 1. ? mix(s.r, s.g, b) : b < 2. ? mix(s.g, s.b, b - 1.) : mix(s.b, s.a, min(b - 2., 1.));
}
void main(){
  vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y; float li = 0.;
  float m = word(q, uBlur);
  if (uMode == 3) {            // 日食：黒い本体のまわりのコロナ
    vec2 d = q - uL1.xy; float r = length(d) / uL1.z; vec2 c = d / (length(d) + .0001);
    float n = vn(c * 2.2 + 9. + uT * .05) * .6 + vn(c * 5. + 20. - uT * .07) * .4;
    li = uI1 * (exp(-max(r - .8, 0.) * mix(5.5, 2.2, n)) * 1.5 + .16 / (1. + r * r)) + uI2 * glow(q, uL2);
  } else if (uMode == 4) {     // 夜明け：地平線から
    float d = q.y - uL1.y, x = (q.x - uL1.x) / uL1.z;
    float sky = exp(-max(d, 0.) / uL1.w) * (exp(-x * x) * 1.6 + .35) + exp(-abs(d) * 90.) * exp(-x * x * .8) * .8;
    li = uI1 * sky * (d < 0. ? .3 * exp(d * 3.) : 1.) + uI2;
    if (d < 0.) m = word(vec2(q.x, 2. * uL1.y - q.y), 1.2 + min(1.6, -d * 14.)) * .5 * exp(d * 7.) * (1. - uEnd);   // 床への映り込み
  } else if (uMode == 5) {     // ライト：丸い光
    float r = length((q - uL1.xy) / uL1.zw); li = uI1 * (smoothstep(1.15, .25, r) + .1 / (1. + r * r * 3.));
  } else {
    li = uI1 * glow(q, uL1) + uI2 * glow(q, uL2);
  }
  if (uMode == 6 && uLen > .001) {   // 影：光から遠ざかる向きに伸びる、やわらかい影
    float s = 0., w = 0., j = h12(gl_FragCoord.xy);
    for (int i = 0; i < 26; i++) { float k = (float(i) + j) / 26., a = 1. - k * .75; s += word(uL1.xy + (q - uL1.xy) * (1. - uLen * k), min(uBlur + k * 2.2 * min(uLen * 3., 1.), 3.)) * a; w += a; }
    m = min(mix(m, s / w * 1.5, smoothstep(0., .25, uLen)), 1.);
  }
  float c = 1. - (1. - uAmb) * exp(-li);
  if (uWrap > 0.) m *= mix(1., smoothstep(.2, .95, word(q, 1.)), uWrap * smoothstep(.5, 1., c));   // 強い光が輪郭を食う
  c = mix(c, ${WHITE}, uEnd);
  vec3 col = vec3(c); col.b += .008 * smoothstep(.7, .95, c) * (1. - smoothstep(.97, 1., c));
  col = mix(col, min(col, vec3(${INK}, ${INK}, .122)), clamp(m * uInk, 0., 1.));
  if (uTri + uTriG > 0.) { float d = triD(q), px = .7 / uRes.y; col = mix(col, RED * min(uTri, 1.), smoothstep(px, -px, d) * smoothstep(0., .12, uTri)); col += vec3(.9, .1, .06) * uTriG * exp(-max(d, 0.) * 34.) * step(0., d); }
  gl_FragColor = vec4(col + dither(), 1.);
}`;
// 手前にかぶさる光：本体の縁までにじむ白い光と、赤い針の光
const FRONT = /* glsl */`
void main(){
  vec2 q = (gl_FragCoord.xy - .5 * uRes) / uRes.y; float r = length(q - uDot.xy);
  vec3 col = vec3(1.) * uVeil * glow(q, uL1) + vec3(1., .16, .1) * uDot.w * (exp(-r * r / (uDot.z * uDot.z)) * .5 + .05 / (1. + r * r * 60.));
  gl_FragColor = vec4(col, 0.);
}`;
const ADD = { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor };

export function makeStage(word) {
  const v4 = () => ({ value: new T.Vector4() }), f = () => ({ value: 0 });
  const uni = { uRes: { value: new T.Vector2(1, 1) }, uTex: { value: word.tex }, uWord: v4(), uL1: v4(), uL2: v4(), uDot: v4(), uTA: { value: new T.Vector2() }, uTB: { value: new T.Vector2() } };
  for (const k of ['uT', 'uMode', 'uAmb', 'uEnd', 'uInk', 'uBlur', 'uWrap', 'uI1', 'uI2', 'uLen', 'uVeil', 'uTri', 'uTriG']) uni[k] = f();
  const quad = (fs, order, o) => {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: HEAD + fs, uniforms: uni, depthTest: false, depthWrite: false, toneMapped: false, ...o }));
    m.frustumCulled = false; m.renderOrder = order; return m;
  };
  const set = (o) => { for (const k in o) { if (Array.isArray(o[k])) uni[k].value.set(...o[k]); else uni[k].value = o[k]; } };
  return { uni, set, back: quad(BACK, -10), front: quad(FRONT, 10, ADD) };
}

// 星：散らばった点が文字の形に集まる
export function makeStars(word, uni, N = 7000) {
  const g = new T.BufferGeometry(), to = new Float32Array(N * 3), rnd = new Float32Array(N * 4).map(() => Math.random());
  for (let k = 0; k < N;) { const x = Math.random() * TW | 0, y = Math.random() * TH | 0; if (word.sharp[y * TW + x] > 128) { to[k * 3] = x / TW - 0.5; to[k * 3 + 1] = -(y / TH - 0.5) * TH / TW; k++; } }
  g.setAttribute('position', new T.BufferAttribute(to, 3)); g.setAttribute('rnd', new T.BufferAttribute(rnd, 4));
  const u = { uRes: uni.uRes, uT: uni.uT, uWord: uni.uWord, uG: { value: 0 }, uA: { value: 0 }, uPtr: { value: new T.Vector3() } };
  const m = new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...ADD, vertexShader: /* glsl */`
    attribute vec4 rnd; uniform vec2 uRes; uniform float uT, uG; uniform vec4 uWord; uniform vec3 uPtr; varying float vA;
    void main(){
      float asp = uRes.x / uRes.y, g = smoothstep(rnd.z * .45, .55 + rnd.z * .45, uG), a = uT * (.02 + .05 * rnd.w) * .25;
      vec2 f = mat2(cos(a), sin(a), -sin(a), cos(a)) * ((rnd.xy - .5) * vec2(asp * 1.25, 1.25)) + .03 * vec2(sin(uT * .5 + rnd.z * 40.), cos(uT * .4 + rnd.w * 40.));
      vec2 w = uWord.xy + position.xy * uWord.z; float sw = (1. - g) * g * 2.2 * (rnd.w - .3);
      vec2 q = w + mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * (f - w) * (1. - g);
      vec2 e = q - uPtr.xy; float r = length(e); q += e / (r + .001) * .09 * exp(-r * r * 70.) * uPtr.z;   // 触ったところをよける
      gl_Position = vec4(q.x * 2. / asp, q.y * 2., 0., 1.);
      float tw = .55 + .45 * sin(uT * (1. + rnd.x * 2.) + rnd.y * 60.);
      vA = mix(.3 + .7 * pow(rnd.w, 4.), .95, g) * mix(tw, 1., g);
      gl_PointSize = uRes.y / 900. * mix(2.4 + 4.2 * pow(rnd.w, 8.), 3., g);
    }`, fragmentShader: 'uniform float uA; varying float vA; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(smoothstep(.5, .15, r) * vA * uA), 0.); }' });
  const p = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = -5; p.visible = false; p.userData.u = u; return p;
}
