// ロゴの見比べページ
import '@fontsource-variable/instrument-sans/wdth.css';
import '@fontsource/zen-kaku-gothic-new/400.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import { svgA } from './logo-a.js';

const ROWS = [
  ['fill', 'A. 中を赤く', '今の文字の形は変えず、A の中の三角だけを赤くする。', 'ember-a'],
  ['open', 'B. 横棒なし', 'A の横棒をなくし、代わりに赤い三角を置く。', 'ember-v'],
  ['solo', 'C. 三角だけ', 'A そのものを赤い三角にする。', null],
];
const logo = (s, size) => `<span class="logo" role="img" aria-label="PLANETES"${size ? ` style="--fs:${size}px"` : ''}>PL${svgA(s)}NETES</span>`;
document.querySelector('#rows').innerHTML = ROWS.map(([s, name, text, hash]) => `<section>
  <h2>${name}</h2><p>${text}${hash ? ` <a href="./opening.html#${hash}">オープニングで見る</a>` : ''}</p>
  <div class="pair"><div class="face">${logo(s)}</div><div class="face night">${logo(s)}</div>
  <div class="small">${logo(s, 40)}${logo(s, 24)}${logo(s, 17)}<span class="mark">${svgA(s)}</span></div></div></section>`).join('');
