// トップの演出「真っ暗から」。スクロール量 p（0〜1）だけで、光・文字・本体の構えが決まる。
// 本番のトップ（scenes.js）と、見比べページ（opening.js の 2 番・11 番）で同じものを使う
import { smooth, lerp, clamp } from './kit.js';

// 文字の道すじ：本体の後ろから、広がりながら下がる
export const path = (p, a = 0, b = 0.72, low = -0.25) => { const x = clamp((p - a) / (b - a)), e = 1 - (1 - x) ** 2; return { s: 0.3 + 0.7 * e, y: low * e }; };

// wide：画面の横長さに合わせた光の幅　low：文字が最後に止まる高さ
export function blackout(p, t, wide, low) {
  const S = (a, b) => smooth(a, b, p), on = S(0.03, 0.72), breath = 1 + 0.06 * Math.sin(t * 1.4), word = path(p, 0.12, 0.74, low);
  return {
    word,
    u: {
      uL1: [0, lerp(0.03, word.y * 0.7, S(0.2, 0.7)), lerp(0.16, 1.5, on ** 1.6) * wide, lerp(0.16, 0.85, on ** 1.6)], uI1: 2.8 * S(0.03, 0.5) * breath,
      uBlur: 1.8 * (1 - S(0.3, 0.72)), uWrap: 1 - S(0.8, 1), uVeil: 0.06 * S(0.2, 0.6) * (1 - S(0.75, 0.97)), uEnd: S(0.74, 0.98),
    },
    light: S(0.5, 0.95),                                                   // いつもの照明（0 = 真っ黒なシルエット）
    back: [0, 0.004, -0.09, 0.05 * S(0.03, 0.3) * (1 - S(0.7, 0.95))],    // 本体の後ろの小さな灯り（位置と強さ）
  };
}

// 照明の切り替え。light(1) がいつもの状態
export function makeLamps(kit) {
  const T = kit.THREE, l = {};
  kit.scene.children.forEach((o) => { if (o.userData.skin) return; if (o.isHemisphereLight) l.hemi = o; else if (o.isDirectionalLight) l[o.castShadow ? 'key' : 'rim'] = o; });
  const pl = new T.PointLight(0xffffff, 0, 0, 2); kit.scene.add(pl);
  return {
    light(k) { kit.scene.environmentIntensity = 1.8 * k; l.key.intensity = 0.6 * k; l.rim.intensity = 0.7 * k; l.hemi.intensity = 0.45 * k; kit.skin.level = k; },
    lamp(x, y, z, i) { pl.position.set(x, y, z); pl.intensity = i; },
  };
}
