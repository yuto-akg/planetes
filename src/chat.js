// チャットの場面：スクロールで 1 つずつ届く。戻れば、同じ順に戻る
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// それぞれの吹き出しの [入力中が始まる位置, 届く位置]。最後だけ、一度やめて考え直す。0.74 から先は、全部見えたまま止まる
const TIMES = [[0, 0.02], [0.07, 0.15], [0.19, 0.27], [0.31, 0.41], [0.46, 0.52], [0.63, 0.74]], FIRST_TRY = [0.55, 0.6];

export function playChat({ reduced }) {
  const box = document.querySelector('.chat'); if (!box || reduced) return;   // 動きを減らす設定では、最初から全部見せる
  const list = [...box.querySelectorAll('li')], last = list.length - 1;
  list.forEach((li) => li.insertAdjacentHTML('beforeend', '<i class="dots" aria-hidden="true"><b></b><b></b><b></b></i>')); box.classList.add('is-live');
  const draw = ({ progress: p }) => list.forEach((li, i) => {
    const [from, on] = TIMES[i];
    li.classList.toggle('is-typing', (p >= from && p < on) || (i === last && p >= FIRST_TRY[0] && p < FIRST_TRY[1])); li.classList.toggle('is-on', p >= on);
  });
  ScrollTrigger.create({ trigger: box, start: 'top top', end: 'bottom bottom', onUpdate: draw, onRefresh: draw });
}
