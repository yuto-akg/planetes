// 作業用：http://…/planetes/?size で開くと、トップの文字の大きさを試せるつまみが出る。公開版には入らない（DEV のときだけ読み込む）
export function tuneWord(word, top) {
  const box = document.createElement('label'), size = () => { box.querySelector('small').textContent = `画面 ${innerWidth} × ${innerHeight}`; };
  box.style.cssText = 'position:fixed;left:20px;bottom:20px;z-index:99;display:flex;align-items:center;gap:10px;padding:12px 16px;border-radius:14px;background:#fff;color:#1d1d1f;font:600 14px/1 sans-serif;box-shadow:0 2px 16px rgba(0,0,0,.18)';
  box.innerHTML = 'PLANETES の大きさ <input type="range" min="8" max="24" step="0.5" value="16" style="width:180px;accent-color:#1d1d1f"><output style="width:2.4em">16</output><small style="font-weight:400"></small>';
  document.body.append(box); size(); addEventListener('resize', size);
  const [r, o] = box.querySelectorAll('input, output');
  r.addEventListener('input', () => { word.style.setProperty('--wh', r.value); o.textContent = r.value; });
  scrollTo(0, (top.offsetHeight - innerHeight) * 0.9);
}
