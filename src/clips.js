// 実物の動画：見えているあいだだけ再生する。音はなし
export function playInView({ reduced }) {
  const io = new IntersectionObserver((es) => es.forEach(({ target: v, isIntersecting: on }) => { if (on) v.play().catch(() => {}); else v.pause(); }), { threshold: 0.35 });
  document.querySelectorAll('video[loop]').forEach((v) => { v.muted = true; if (!reduced) io.observe(v); });   // 動きを減らす設定では、1 枚目の絵のまま
}
