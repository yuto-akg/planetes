// スクロールに合わせて Blender の連番画像を 1 コマずつ進める
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const COUNT = 100;   // これより後のコマは赤い三角が枠に隠れるので使わない
const url = (i) => `${import.meta.env.BASE_URL}film/look/${String(i).padStart(3, '0')}.webp`;

export function initFilm(section) {
  const canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
  const lines = section.querySelectorAll('.film-lines li');
  const frames = new Array(COUNT).fill(null);
  let want = 0, shown = -1, started = false;

  // 目的のコマがまだ届いていないときは、読み込み済みのいちばん近いコマを出す
  const nearest = (i) => {
    for (let d = 0; d < COUNT; d++) { if (frames[i - d]) return i - d; if (frames[i + d]) return i + d; }
    return -1;
  };
  const draw = () => {
    const i = nearest(want); if (i < 0 || i === shown) return;
    const im = frames[i];
    if (canvas.width !== im.naturalWidth) { canvas.width = im.naturalWidth; canvas.height = im.naturalHeight; }
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(im, 0, 0);
    shown = i; section.classList.add('is-ready');
  };
  const load = async (i) => {
    const im = new Image(); im.src = url(i);
    try { await im.decode(); frames[i] = im; draw(); } catch { /* 1 コマ欠けても隣のコマで続ける */ }
  };
  // 粗い間隔から順に読み、早くスクロールされても飛びにくくする
  const start = async () => {
    if (started) return; started = true;
    const order = []; const seen = new Set();
    for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < COUNT; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    const worker = async () => { while (order.length) await load(order.shift()); };
    await Promise.all(Array.from({ length: 6 }, worker));
  };

  ScrollTrigger.create({ trigger: section, start: 'top 250%', once: true, onEnter: start });
  ScrollTrigger.create({
    trigger: section, start: 'top top', end: 'bottom bottom',
    onUpdate: ({ progress: p }) => {
      want = Math.round(Math.min(1, p / 0.94) * (COUNT - 1)); draw();
      const n = p < 0.32 ? 0 : p < 0.64 ? 1 : 2;
      lines.forEach((li, i) => li.classList.toggle('on', i === n));
    },
  });
}
