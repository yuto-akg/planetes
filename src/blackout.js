// トップの演出「真っ暗から」。スクロール量 p（0〜1）だけで、光・文字・本体の構えが決まる。
// 本番のトップ（scenes.js）と、見比べページ（opening.js の 2 番・11 番）で同じものを使う
import { smooth, lerp, clamp } from './kit.js';

// 文字の道すじ：本体の後ろから、広がりながら下がる
export const path = (p, a = 0, b = 0.72, low = -0.25) => { const x = clamp((p - a) / (b - a)), e = 1 - (1 - x) ** 2; return { s: 0.3 + 0.7 * e, y: low * e }; };

const ramp = (a, b, p) => { const x = clamp((p - a) / (b - a)); return 0.5 * x + 0.5 * x * x * (3 - 2 * x); };   // ほぼ一定の速さで、両端だけなめらか

// 本体を照らす光の位置：正面（カメラ側）から始まり、いつもの照明（左上）へ落ち着く
const REST = [-0.24, 0.42, -0.2], LEN = Math.hypot(...REST), A = 140 * Math.PI / 180;
const lampAt = (p) => {
  const go = smooth(0.22, 0.9, p), r = 0.6 * lerp(0.12, 1, go), f = lerp(1, 0.31, go), x = Math.cos(A) * r, y = Math.sin(A) * r;   // 画面の右・上・手前
  const v = [x, Math.max(0.12, y * 0.49 + f * 0.87), -y * 0.87 + f * 0.49], m = LEN / Math.hypot(...v), e = smooth(0.7, 0.95, p);   // 場面の座標に直す
  return v.map((c, i) => lerp(c * m, REST[i], e));
};

// wide：画面の横長さに合わせた光の幅　low：文字が最後に止まる高さ
export function blackout(p, t, wide, low) {
  const S = (a, b) => smooth(a, b, p), L = (a, b) => ramp(a, b, p), word = path(p, 0.12, 0.74, low), size = 0.32 + 0.68 * L(0.1, 0.85);
  return {
    word,
    u: {   // 背景：中央の光が、本体の明るさと一緒に広がる
      uL1: [0, lerp(0.03, word.y * 0.7, S(0.2, 0.7)), lerp(0.16, 1.5, size) * wide, lerp(0.16, 0.85, size)], uI1: 2.1 * S(0.04, 0.8) * (1 + 0.06 * Math.sin(t * 1.4)),
      uBlur: 1.8 * (1 - S(0.35, 0.75)), uWrap: 1 - S(0.8, 1), uVeil: 0.015 * S(0.2, 0.6) * (1 - S(0.75, 0.97)), uAmb: 0, uEnd: S(0.65, 0.98),
    },
    light: 0.25 * L(0.02, 0.4) + 0.75 * L(0.35, 0.92),   // まわりの照明（0 = 真っ黒、1 = いつもの明るさ）
    front: 1.5 * L(0, 0.3) - 0.5 * L(0.55, 0.92), pos: lampAt(p),   // 本体を照らす光の強さと位置
  };
}

// 照明の切り替え。light(1) がいつもの状態
export function makeLamps(kit) {
  const T = kit.THREE, l = {};
  kit.scene.children.forEach((o) => { if (o.userData.skin) return; if (o.isHemisphereLight) l.hemi = o; else if (o.isDirectionalLight) l[o.castShadow ? 'key' : 'rim'] = o; });
  const pl = new T.PointLight(0xffffff, 0, 0, 2); kit.scene.add(pl);
  return {
    light(k, front = k, pos = REST) { kit.scene.environmentIntensity = 1.8 * k; l.key.intensity = 0.6 * k; l.rim.intensity = 0.7 * k; l.hemi.intensity = 0.45 * k; kit.skin.level = front; kit.skin.light.position.set(...pos); },
    lamp(x, y, z, i) { pl.position.set(x, y, z); pl.intensity = i; },
  };
}
