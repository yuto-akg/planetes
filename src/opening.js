// オープニングだけの見比べページ。案ごとに URL（# の後ろ）が変わる。
// どの案もスクロール量だけで決まる動きにしてあり、最後は同じ「白い画面に黒い PLANETES」に着地する
import './style.css';
import './proto.css';
import './opening.css';
import { createKit, smooth, lerp, clamp, damp } from './kit.js';
import { makeWord, makeStage, makeStars, WHITE, TW, TEXT_W } from './opening-stage.js';

const $ = (s) => document.querySelector(s), TAU = Math.PI * 2;
const [kit, word] = await Promise.all([createKit({ maxDpr: 1.25 }), makeWord()]), T = kit.THREE;
const { uni, set, back, front } = makeStage(word), stars = makeStars(word, uni);

// ---- 照明 ----
const lamps = {}; kit.scene.children.forEach((o) => { if (o.isHemisphereLight) lamps.hemi = o; else if (o.isDirectionalLight) lamps[o.castShadow ? 'key' : 'rim'] = o; });
const pl = new T.PointLight(0xffffff, 0, 0, 2), nl = new T.PointLight(0xff3a24, 0, 0, 2); kit.scene.add(pl, nl);   // nl：赤い針のまわりだけを照らす
// k：いつもの照明の強さ（0 = 真っ黒なシルエット、1 = 今のトップと同じ）
const light = (k) => { kit.scene.environmentIntensity = 1.8 * k; lamps.key.intensity = 0.6 * k; lamps.rim.intensity = 0.7 * k; lamps.hemi.intensity = 0.45 * k; };
const lamp = (x, y, z, i) => { pl.position.set(x, y, z); pl.intensity = i; };

// ---- 指・マウス ----
const ptr = { x: 0, y: 0, tx: 0, ty: 0, w: 0, last: -9e9, down: false }, stage = $('.op-stage');
const aim = (e) => { const r = stage.getBoundingClientRect(); ptr.tx = (e.clientX - r.left - r.width / 2) / r.height; ptr.ty = -(e.clientY - r.top - r.height / 2) / r.height; ptr.last = performance.now(); };
stage.addEventListener('pointermove', aim);
stage.addEventListener('pointerdown', (e) => { aim(e); ptr.down = true; });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { ptr.down = false; });
stage.addEventListener('contextmenu', (e) => e.preventDefault());

// 今のトップと同じ道すじ：本体の後ろから、広がりながら下がる
const path = (p, a = 0, b = 0.72) => { const x = clamp((p - a) / (b - a)), e = 1 - (1 - x) ** 2; return { s: 0.3 + 0.7 * e, y: -0.25 * e }; };
const STILL = { s: 1, y: -0.25 }, LOW = [0.42, 0.265, -0.1];   // 最後の構え（高さ・距離・画面上のずらし）

// 2 番の流れ（11 番でも使う）
const blackout = (c) => {
  const { S } = c, on = S(0.03, 0.72), br = 1 + 0.06 * Math.sin(c.t * 1.4);
  c.word = path(c.p, 0.12, 0.74);
  set({ uL1: [0, lerp(0.03, c.word.y * 0.7, S(0.2, 0.7)), lerp(0.16, 1.5, on ** 1.6) * c.wide, lerp(0.16, 0.85, on ** 1.6)], uI1: 2.8 * S(0.03, 0.5) * br,
    uBlur: 1.8 * (1 - S(0.3, 0.72)), uWrap: 1 - S(0.8, 1), uVeil: 0.06 * S(0.2, 0.6) * (1 - S(0.75, 0.97)), uEnd: S(0.74, 0.98) });
  light(S(0.5, 0.95)); lamp(0, 0.004, -0.09, 0.05 * S(0.03, 0.3) * (1 - S(0.7, 0.95)));
};

// 11 番：2 番の流れに、暗い赤の針を足す
const ember = (c) => { blackout(c); c.red = (0.1 + 0.015 * Math.sin(c.t * 1.3)) * (1 - c.S(0.3, 0.85)); c.halo = 0.036; };
// 12・13 番：11 番＋ A の赤い三角。A の三角が本体に隠れないよう、本体を少し上へ、文字を少し下へ
const emberA = (c) => {
  ember(c); const { S } = c, e = S(0, 0.8), w = path(c.p, 0.12, 0.74); w.y *= 1.16; c.word = w;
  c.view = [lerp(0.5, 0.42, e), lerp(0.28, 0.275, e), lerp(0.01, -0.165, e)];
  const on = S(0.24, 0.62), peak = on * (1 - S(0.74, 0.98)); set({ uTri: on * lerp(0.62, 1, S(0.55, 0.9)), uTriG: 0.16 * peak });
};

// ---- 案：[名前, 説明, 暗く始まるか, 最初の案内, 動き] ----
// c.S(a, b) はスクロールの a〜b で 0→1。c.f は触った位置（触っていないときは、ひとりでに動く）
const IDEAS = {
  backlight: ['なめらかな逆光', '見えない状態から少しずつ濃くなり、一番手前に来たところで、ふわーんと光る。', 0, 'スクロール', (c) => {
    const { S } = c, on = S(0.5, 0.9);
    c.word = path(c.p, 0, 0.8);
    set({ uAmb: WHITE - 0.24 * S(0.02, 0.5) * (1 - S(0.6, 0.95)), uInk: 0.3 * S(0.1, 0.55) + 0.7 * S(0.48, 0.84), uBlur: 2.7 * (1 - S(0.12, 0.82)),
      uL1: [0, c.word.y, lerp(0.35, 1.25, on) * c.wide, lerp(0.12, 0.5, on)], uI1: 2.2 * on, uWrap: on * (1 - S(0.86, 1)), uVeil: 0.08 * on * (1 - S(0.84, 1)), uEnd: S(0.86, 1) });
    c.shadow = 0.3 * (1 - S(0.1, 0.4)); light(1);
  }],
  blackout: ['真っ暗から', '何も見えない黒。本体の後ろで光がぼわーっと広がり、輪郭、文字の順に現れる。', 1, 'スクロールで、光がともる', blackout],
  eclipse: ['日食', '真上から見た本体が、黒い太陽になる。ふちからあふれた光が、文字を照らす。', 1, 'スクロール。ふちの光は、指やマウスについてくる', (c) => {
    const { S } = c, turn = S(0.46, 0.82), spill = S(0.36, 0.84), a = Math.atan2(c.f.y - 0.02, c.f.x), R = 0.262 * c.fit;
    const ex = Math.cos(a) * R * 0.98, ey = Math.sin(a) * R * 0.98;
    c.word = path(c.p, 0.4, 0.8); c.view = [lerp(1.5, LOW[0], turn), lerp(0.285, LOW[1], turn), lerp(0, LOW[2], turn)]; c.flat = 1 - turn;
    set({ uMode: 3, uL1: [0, lerp(0, 0.1, turn), R, 1], uI1: 1.25 * S(0.02, 0.34) * (1 - turn), uI2: 2.6 * S(0.14, 0.42),
      uL2: [lerp(ex, 0, spill), lerp(ey, -0.2, spill), lerp(0.05, 1.5 * c.wide, spill ** 1.5), lerp(0.05, 0.75, spill ** 1.5)],
      uBlur: 1.6 * (1 - S(0.5, 0.8)), uWrap: 1 - S(0.84, 1), uEnd: S(0.78, 0.99) });
    light(S(0.6, 0.96)); lamp(ex * 0.14, 0.05, -ey * 0.14, 0.004 * S(0.1, 0.4) * (1 - turn));
  }],
  dawn: ['夜明け', '地平線が白み、文字が朝日のように昇ってくる。光の場所は、指やマウスで動く。', 1, 'スクロールで、夜が明ける', (c) => {
    const { S } = c, up = S(0.16, 0.7), cap = word.cap * TEXT_W / TW * c.ww / 2, hz = -0.254 - cap;
    c.word = { s: 1, y: lerp(hz - cap - 0.03, -0.25, up) }; c.hy = lerp(-0.02, 0, up);
    set({ uMode: 4, uL1: [c.f.x * 0.6 * (1 - S(0.6, 0.9)), hz, lerp(0.3, 1.5, S(0.1, 0.75)), lerp(0.025, 0.75, S(0.08, 0.8) ** 1.5)], uI1: 1.9 * S(0, 0.4), uI2: 1.4 * S(0.55, 0.9), uBlur: 0.5 * (1 - up), uEnd: S(0.76, 0.99) });
    light(S(0.45, 0.95)); lamp(c.f.x * 0.1, -0.04, -0.07, 0.03 * S(0.05, 0.4) * (1 - S(0.7, 0.95)));
  }],
  torch: ['ライトで探す', '真っ暗な部屋を、自分の光で照らす。スクロールすると、光が部屋いっぱいに広がる。', 1, 'マウスや指で、照らして探す', (c) => {
    const { S } = c, r = lerp(0.2, 2.6, S(0.15, 0.85) ** 1.8), k = 1 - S(0.5, 0.85);
    c.view = LOW;
    set({ uMode: 5, uL1: [c.f.x * k, c.f.y * k, r, r], uI1: 2.4, uBlur: 0.25 * k, uEnd: S(0.66, 0.96), uVeil: 0.05 * (1 - S(0.5, 0.8)) });
    light(S(0.4, 0.92)); lamp(c.f.x * 0.14, (c.f.y - 0.1) * 0.14 + 0.03, 0.13, 0.045 * (1 - S(0.6, 0.92)));
  }],
  shadow: ['影が文字になる', '白い部屋に伸びた、ぼやけた影。光が正面に来ると、影が縮んで文字になる。', 0, 'マウスや指で、光を動かす', (c) => {
    const { S } = c, go = S(0.08, 0.84), k = 1 - S(0.55, 0.85);
    c.word = path(c.p, 0, 0.8);
    set({ uMode: 6, uAmb: WHITE - 0.17 * S(0.02, 0.35) * (1 - S(0.66, 0.96)), uI1: 1.7 * S(0.02, 0.4), uLen: 0.85 * (1 - go), uInk: S(0.03, 0.8), uBlur: 1.8 * (1 - go), uEnd: S(0.84, 1),
      uL1: [c.f.x * 0.8 * k, lerp(-0.2, c.f.y * 0.5 + 0.1, k), lerp(0.28, 1.2, S(0.5, 0.9)), lerp(0.28, 0.6, S(0.5, 0.9))] });
    c.shadow = 0.3 * (1 - S(0.05, 0.3)); light(1);
  }],
  needle: ['赤い針から', '暗闇で、赤い針だけが光っている。迷っていた針が止まると、そこから光が広がる。', 1, '針は、指やマウスのほうを向く', (c) => {
    const { S } = c, lock = S(0.26, 0.42), on = S(0.38, 0.8), up = S(0.42, 0.82);
    c.word = path(c.p, 0.36, 0.8); c.view = [lerp(1.2, LOW[0], up), lerp(0.215, LOW[1], up), lerp(0, LOW[2], up)]; c.flat = 1 - up;
    c.head = (Math.atan2(-c.f.x, c.f.y + 0.001) + 0.18 * Math.sin(c.t * 2.2)) * (1 - lock); c.red = 1 - S(0.5, 0.85);
    set({ uL1: [0, lerp(0.05, -0.17, on), lerp(0.12, 1.5, on ** 1.5) * c.wide, lerp(0.12, 0.8, on ** 1.5)], uI1: 2.8 * on, uBlur: 1.6 * (1 - S(0.5, 0.78)), uWrap: 1 - S(0.84, 1), uVeil: 0.08 * on * (1 - S(0.74, 0.95)), uEnd: S(0.78, 0.99) });
    light(0.02 + 0.98 * S(0.5, 0.95));
  }],
  stars: ['星が集まる', '散らばった星が引き寄せられて、PLANETES になる。集まりきると、光があふれる。', 1, 'スクロールで集まる。触ると、星がよける', (c) => {
    const { S } = c, on = S(0.6, 0.9);
    c.stars = [c.p / 0.6, 1 - S(0.74, 0.9)]; c.view = LOW;
    set({ uAmb: 0.012, uL1: [0, -0.25, lerp(0.5, 1.5, on) * c.wide, lerp(0.07, 0.8, on)], uI1: 0.1 * S(0.3, 0.6) + 2.8 * on, uInk: S(0.62, 0.78), uBlur: 0.9 * (1 - S(0.66, 0.84)), uWrap: on * (1 - S(0.86, 1)), uVeil: 0.06 * on * (1 - S(0.8, 0.98)), uEnd: S(0.8, 0.99) });
    light(0.16 + 0.84 * S(0.5, 0.95)); lamp(0, -0.03, -0.08, 0.03 * S(0.3, 0.7) * (1 - S(0.8, 0.98)));
  }],
  orbit: ['光が公転する', '小さな光が惑星のように本体を回る。通りすぎるところだけ、文字と輪郭が見える。', 1, 'スクロールで、光が回る', (c) => {
    const { S } = c, a = -0.6 + c.p * TAU * 2.1 + c.t * 0.35, d = Math.sin(a), behind = smooth(-0.35, 0.3, d), on = S(0.5, 0.88);
    const x = -Math.cos(a) * Math.min(0.68, c.asp * 0.44), y = -0.16 + d * 0.05, r = lerp(0.05, 0.034, behind);
    c.view = LOW;
    set({ uL1: [x, y, r, r], uI1: 3 * S(0, 0.04) * (1 - S(0.8, 0.96)), uL2: [lerp(x, 0, on), lerp(y, -0.2, on), lerp(0.3, 1.5 * c.wide, on), lerp(0.24, 0.85, on)], uI2: S(0, 0.06) * lerp(0.35 + 0.65 * behind, 2.8, on),
      uBlur: 0.2 * (1 - on), uWrap: on * (1 - S(0.86, 1)), uVeil: (1 - behind) * S(0, 0.04) * (1 - S(0.7, 0.9)), uEnd: S(0.78, 0.99) });
    light(0.015 + 0.985 * S(0.5, 0.95)); lamp(x * 0.15, 0.005, -d * 0.1, 0.03 * (1 - S(0.8, 0.98)));
  }],
  hold: ['長押しで起動', '画面を押しつづけると、光がたまっていく。満ちた瞬間に目を覚ます。', 1, '画面を長押し（スクロールでも進みます）', (c) => {
    // 満ちたら、そのまま点いたままにする
    c.charge = clamp((c.charge ?? 0) + (ptr.down ? c.dt / 2.6 : c.charge >= 1 ? 0 : -c.dt / 1.2));
    c.q = damp(c.q ?? 0, Math.max(c.p, c.charge), 5, c.dt);
    const S = (a, b) => smooth(a, b, c.q), g = S(0.02, 0.8), e = S(0, 0.8), br = 0.5 + 0.5 * Math.sin(c.t * 1.6), shake = S(0.2, 0.75) * (1 - S(0.75, 0.85)) * 0.0005;
    c.word = path(c.q, 0.1, 0.8); c.nudge = [Math.sin(c.t * 61) * shake, Math.cos(c.t * 53) * shake]; c.view = [lerp(0.5, LOW[0], e), lerp(0.28, LOW[1], e) - 0.018 * g * (1 - S(0.8, 1)), lerp(0.01, LOW[2], e)];
    set({ uL1: [0, lerp(0.02, -0.17, g), lerp(0.2, 1.5, g * g) * c.wide, lerp(0.2, 0.85, g * g)], uI1: 0.1 + 0.1 * br + 2.7 * g, uBlur: 1.8 * (1 - S(0.35, 0.8)), uWrap: 1 - S(0.86, 1), uVeil: 0.08 * g * (1 - S(0.82, 0.98)), uEnd: S(0.8, 0.98) });
    light(S(0.6, 0.97)); lamp(0, 0.002, -0.09, (0.015 + 0.015 * br + 0.05 * g) * (1 - S(0.8, 0.97)));
  }],
  ember: ['真っ暗から＋赤い針', '真っ暗な中で、赤い針だけがほのかに光って漂う。後ろから光が明けるにつれて、いつもの針の色に馴染んでいく。', 1, 'スクロールで、光が明けていく', (c) => {
    ember(c);
  }],
  'ember-a': ['赤い A（中を赤く）', '11 番の続き。文字が現れると、A の中の三角形が針と同じ赤に灯る。', 1, 'スクロールで、光が明けていく', (c) => emberA(c), 'fill'],
  'ember-v': ['赤い A（横棒なし）', 'A の横棒をなくして、代わりに赤い三角を置く。コンパスの針そのものに見える形。', 1, 'スクロールで、光が明けていく', (c) => emberA(c), 'open'],
};

// ---- 場面 ----
const KEYS = Object.keys(IDEAS), track = $('#track'), wordEl = $('.top-word'), hint = $('#hint'), needleAt = new T.Vector3();
let id = KEYS[0], st = {}, P = 0, auto = null;
const room = () => track.offsetHeight - innerHeight, END = 0.94;   // 最後の 6% は止めて見せる
const view = kit.addView({
  canvas: $('#c'),
  init(v) {
    v.u = kit.makeUnit(); v.tilt = new T.Group(); v.tilt.add(v.u.root);
    v.sh = kit.makeShadow(0.15); v.sh.position.y = -0.062;
    v.group.add(back, front, stars, v.tilt, v.sh); v.needle = v.u.movers.Dial.children[0].children.at(-1); v.h = 0;
  },
  update(v, t, dt) {
    if (auto) { const k = Math.max(0, performance.now() - auto) / 7500; scrollTo(0, k * room()); if (k >= 1) stop(); }
    P = damp(P, clamp(scrollY / room() / END), 4.2, dt); const p = P > 0.999 ? 1 : P, w = v.canvas.width, h = v.canvas.height, asp = w / h, vh = stage.clientHeight;
    ptr.w = damp(ptr.w, performance.now() - ptr.last < 3500 ? 1 : 0, 2.5, dt); ptr.x = damp(ptr.x, ptr.tx, 9, dt); ptr.y = damp(ptr.y, ptr.ty, 9, dt);
    const ax = Math.min(0.5, asp * 0.34), f = { x: lerp(Math.sin(t * 0.63) * ax, ptr.x, ptr.w), y: lerp(-0.12 + Math.sin(t * 0.97 + 1) * 0.2, ptr.y, ptr.w) };
    const ww = wordEl.offsetWidth / vh * TW / TEXT_W;
    const c = Object.assign(st, { p, t, dt, asp, ww, f, fit: Math.min(1, asp / 1.05), wide: clamp(asp / 1.6, 0.45, 1.1), S: (a, b) => smooth(a, b, p), view: null, word: STILL, shadow: 0, stars: null, red: 0, halo: 0.055, head: null, flat: 0, hy: 0, nudge: [0, 0] });
    set({ uRes: [w, h], uT: t, uMode: 0, uAmb: 0, uEnd: 0, uInk: 1, uBlur: 0, uWrap: 0, uI1: 0, uI2: 0, uLen: 0, uVeil: 0, uTri: 0, uTriG: 0, uDot: [0, 0, 0.05, 0] }); lamp(0, 0, 0.2, 0); nl.intensity = 0;
    IDEAS[id][4](c);
    const q = c.q ?? p, e = smooth(0, 0.8, q);
    // 文字と「Mark 1」
    uni.uWord.value.set(0, c.word.y, ww * c.word.s, 0);
    wordEl.style.setProperty('--s', c.word.s); wordEl.style.setProperty('--ty', `calc(-50% - ${c.word.y * 100}svh)`); wordEl.style.setProperty('--m', smooth(0.86, 0.97, q));
    // 本体
    const a = t * 0.55, k = 1 - c.flat; v.tilt.rotation.set(0.1 * k, 0, lerp(-0.2, -0.12, e) * k); v.tilt.position.set(c.nudge[0], Math.sin(t * 0.9) * 0.0015 + c.hy + c.nudge[1], 0); v.u.root.rotation.y = a;
    const want = c.head ?? 0; v.h += Math.atan2(Math.sin(want - v.h), Math.cos(want - v.h)) * (1 - Math.exp(-5 * dt));
    v.u.setHeading(-a + v.h + Math.sin(t * 0.5) * 0.5 * (c.head === null ? 1 : smooth(0.8, 1, p)));
    const [el, dist, y] = c.view ?? [lerp(0.5, LOW[0], e), lerp(0.28, LOW[1], e), lerp(0.01, LOW[2], e)]; v.look(0, el, dist, { y, minAspect: 1.05 });
    v.sh.visible = c.shadow > 0.002; v.sh.material.opacity = c.shadow;
    // 赤い針
    v.needle.material.emissiveIntensity = lerp(0.12 * clamp(kit.scene.environmentIntensity / 1.8), 2.6, c.red);
    if (c.red > 0.002) {
      v.camera.updateProjectionMatrix(); v.camera.updateMatrixWorld(); v.group.updateMatrixWorld(true); needleAt.set(0, 0.0012, -0.0243).applyMatrix4(v.needle.matrixWorld);
      nl.position.set(needleAt.x, needleAt.y + 0.012, needleAt.z); nl.intensity = 0.0009 * c.red; needleAt.project(v.camera);
      uni.uDot.value.set(needleAt.x * asp / 2, needleAt.y / 2, c.halo * (1 + 0.06 * Math.sin(t * 2.4)), 0.9 * c.red);
    }
    stars.visible = !!c.stars; if (c.stars) { const u = stars.userData.u; u.uG.value = clamp(c.stars[0]); u.uA.value = c.stars[1]; u.uPtr.value.set(ptr.x, ptr.y, ptr.w); }
    document.body.classList.toggle('is-night', !!IDEAS[id][2] && uni.uEnd.value < 0.35 && !(id === 'dawn' && uni.uI2.value > 0.7)); hint.classList.toggle('is-on', q < 0.05 && !auto);
  },
});

// ---- 操作 ----
// A の形が違う案は、文字の絵を差し替える
const words = { plain: word };
async function useWord(style = 'plain') {
  const w = words[style] ??= await makeWord(style); if ((IDEAS[id][5] ?? 'plain') !== style) return;
  uni.uTex.value = w.tex; if (w.tri) { uni.uTA.value.set(...w.tri[0]); uni.uTB.value.set(...w.tri[2]); }
}
const reset = () => { st = {}; P = 0; scrollTo(0, 0); };
const stop = () => { auto = null; $('#play').textContent = '自動で再生'; };
function show(k, push = true) {
  id = IDEAS[k] ? k : KEYS[0]; stop(); reset(); useWord(IDEAS[id][5]); ptr.last = -9e9; view.t = 0;
  $('#name').textContent = `${KEYS.indexOf(id) + 1}. ${IDEAS[id][0]}`; $('#desc').textContent = IDEAS[id][1]; hint.textContent = IDEAS[id][3];
  const list = $('#list'); list.querySelectorAll('button').forEach((b) => { const on = b.dataset.id === id; b.setAttribute('aria-pressed', String(on)); if (on) list.scrollTo({ left: b.offsetLeft - (list.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); });
  if (push) history.replaceState(null, '', '#' + id);
}
history.scrollRestoration = 'manual';
$('#list').innerHTML = KEYS.map((k, i) => `<button type="button" data-id="${k}">${i + 1}. ${IDEAS[k][0]}</button>`).join('');
$('#list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.id); });
$('#play').addEventListener('click', () => { if (auto) return stop(); reset(); auto = performance.now() + 500; $('#play').textContent = '止める'; });
for (const n of ['wheel', 'touchmove']) addEventListener(n, () => { if (auto) stop(); }, { passive: true });
addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) show(KEYS[(KEYS.indexOf(id) + d + KEYS.length) % KEYS.length]); });
addEventListener('hashchange', () => show(location.hash.slice(1), false));
show(location.hash.slice(1));
window.__op = { show, view, kit, KEYS, ptr, jump(x) { scrollTo(0, x * END * room()); P = x; } };
