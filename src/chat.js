// チャットの場面：見えたら 1 つずつ届く。data-wait は、その返事が届くまでの「入力中」の長さ（ミリ秒）
export function playChat({ reduced }) {
  const box = document.querySelector('.chat'); if (!box || reduced) return;   // 動きを減らす設定では、最初から全部見せる
  const list = [...box.querySelectorAll('li')], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  list.forEach((li) => li.insertAdjacentHTML('beforeend', '<i class="dots" aria-hidden="true"><b></b><b></b><b></b></i>')); box.classList.add('is-live');
  const run = async () => {
    for (const li of list) {
      const wait = +li.dataset.wait || 300; await sleep(450);
      if (wait > 2500) { li.classList.add('is-typing'); await sleep(1100); li.classList.remove('is-typing'); await sleep(800); }   // 一度書いて、消して、考え直す
      li.classList.add('is-typing'); await sleep(wait); li.classList.remove('is-typing'); li.classList.add('is-on');
    }
  };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { rootMargin: '0px 0px -35% 0px' }); io.observe(box);
}
