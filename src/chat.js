// チャットの場面：スクロールで 1 つずつ届く。戻れば、同じ順に戻る
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// それぞれの吹き出しの [入力中が始まる位置, 届く位置]。最後だけ、一度やめて考え直す。0.8 から先は、全部見えたまま止まる
const TIMES = [[0, 0.02], [0.07, 0.14], [0.18, 0.26], [0.3, 0.4], [0.45, 0.5], [0.54, 0.59], [0.7, 0.8]], FIRST_TRY = [0.62, 0.67];

export function playChat({ reduced }) {
  const box = document.querySelector('.chat'); if (!box || reduced) return;   // 動きを減らす設定では、最初から全部見せる
  const list = [...box.querySelectorAll('li')], last = list.length - 1;
  list.forEach((li) => li.insertAdjacentHTML('beforeend', '<i class="dots" aria-hidden="true"><b></b><b></b><b></b></i>')); box.classList.add('is-live');
  const ol = box.querySelector('ol'), pin = box.querySelector('.chat-pin');
  const draw = ({ progress: p }) => { list.forEach((li, i) => {
    const [from, on] = TIMES[i];
    li.classList.toggle('is-typing', (p >= from && p < on) || (i === last && p >= FIRST_TRY[0] && p < FIRST_TRY[1])); li.classList.toggle('is-on', p >= on);
  });
    // 画面に入りきらないときは、いちばん新しい吹き出しが見えるところまで、上へ送る
    const now = list.findLast((li) => li.matches('.is-on, .is-typing')) ?? list[0], room = pin.clientHeight - 24, top = Math.max(68, (pin.clientHeight + 44 - ol.offsetHeight) / 2);
    ol.style.transform = `translateY(${top + Math.min(0, room - top - now.offsetTop - now.offsetHeight) - ol.offsetTop}px)`;
  };
  ScrollTrigger.create({ trigger: box, start: 'top top', end: 'bottom bottom', onUpdate: draw, onRefresh: draw });
}
