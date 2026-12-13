// ロゴの「A」。Instrument Sans（太さ 600）の A を測った形。単位は文字サイズ（em）、左下が原点、上が +
const CX = 0.365;
export const A_X = 1.209;      // PLANETES の中での A の位置（字間 -0.02em のとき）
export const A_W = 0.733;      // A の幅
const mirror = (half) => [...half, ...half.map(([x, y]) => [2 * CX - x, y]).reverse()];

// 外側の形と、横棒
export const OUTER = mirror([[0.025, 0], [0.29, 0.72]]);
export const CUT = [[CX, 0.6015], [0.1545, -0.02], [0.5755, -0.02]];          // 横棒も含めて、内側を全部くり抜く形
const BAR = mirror([[0.2, 0.1787], [0.24, 0.2831]]);
// 赤い三角：[頂点, 左下, 右下]
export const TRI = {
  fill: [[CX, 0.6015], [CX - 0.11, 0.2831], [CX + 0.11, 0.2831]],            // 今の A の穴をそのまま
  open: [[CX, 0.395], [CX - 0.1365, 0], [CX + 0.1365, 0]],                   // 両脚の間に、すき間をあけて
  solo: [[CX, 0.72], [CX - 0.33, 0], [CX + 0.33, 0]],                        // 三角だけで A に見せる
};
const pts = (a) => a.map(([x, y]) => `${x.toFixed(4)},${(0.72 - y).toFixed(4)}`).join(' ');

// 文字の中に置く A（SVG）。高さは大文字と同じ
export function svgA(style) {
  const t = `<polygon class="tri" points="${pts(TRI[style])}"/>`;
  if (style === 'solo') return `<svg class="a" viewBox="0 0 ${A_W} .72" aria-hidden="true">${t}</svg>`;
  const legs = pts([[0.025, 0], [0.29, 0.72], [0.44, 0.72], [0.705, 0], [0.5685, 0], [CX, 0.6015], [0.1615, 0]]);
  return `<svg class="a" viewBox="0 0 ${A_W} .72" aria-hidden="true">${t}<polygon points="${legs}"/>${style === 'fill' ? `<polygon points="${pts(BAR)}"/>` : ''}</svg>`;   // 赤い光が文字にかぶらないよう、三角を下に
}
