// 針の形を決めるページ（needle.html）。本番の Mark の一覧を置き、長さと幅をつまみで変える
import './style.css';
import './proto.css';
import './needle.css';
import barHtml from './bar.html?raw';
import { initMarks } from './marks.js';

const $ = (s) => document.querySelector(s), fly = new DOMParser().parseFromString(barHtml, 'text/html').querySelector('#flyout');
fly.querySelector('.flyout-more').remove(); $('#menu').append(fly);
const marks = initMarks(fly, { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
fly.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') marks.close(); });
fly.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); });   // ここではどこにも移動しない

const len = $('#len'), wid = $('#wid'), sets = [...document.querySelectorAll('[data-v]')], n = (x) => +x.toFixed(2);
function draw() {
  const L = +len.value, W = +wid.value;   // 重心を中心に置く（先まで長さの 2/3、後ろまで 1/3）
  document.querySelectorAll('.nd-big path, .mk-needle path').forEach((p) => p.setAttribute('d', `M${n(L * 2 / 3)} 0 ${n(-L / 3)} ${n(W / 2)}v${n(-W)}z`));
  [len, wid].forEach((r) => { r.nextElementSibling.textContent = r.value; });
  sets.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === `${L},${W}`)));
  history.replaceState(null, '', `#${L},${W}`);   // 読み込み直しても同じ形のまま
}
const put = (v) => { [len.value, wid.value] = v.split(','); draw(); };
[len, wid].forEach((r) => r.addEventListener('input', draw)); sets.forEach((b) => b.addEventListener('click', () => put(b.dataset.v)));
put(/^#[\d.]+,[\d.]+$/.test(location.hash) ? location.hash.slice(1) : '10,10.5');
$('#tone').addEventListener('click', (e) => { const on = document.documentElement.classList.toggle('is-dark'); document.body.classList.toggle('on-black', on); e.target.textContent = on ? '背景を白に' : '背景を黒に'; });
