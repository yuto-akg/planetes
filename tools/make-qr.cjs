// アプリの QR コードを作る。住所が変わったら: node tools/make-qr.cjs https://新しい住所/
// 外部サービスは使わない。npm に同梱の qrcode-terminal の計算部分だけを借りる
const path = require('path'), fs = require('fs'), lib = path.join(path.dirname(process.execPath), 'node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode');
const QR = require(lib), LEVEL = require(path.join(lib, 'QRErrorCorrectLevel')), url = process.argv[2]; if (!/^https:\/\//.test(url ?? '')) throw new Error('https:// で始まる住所を渡してください');
const q = new QR(-1, LEVEL.M); q.addData(url); q.make(); const n = q.getModuleCount(), M = 4; let d = '';
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + M} ${y + M}h1v1h-1z`;
fs.writeFileSync(path.join(__dirname, '../public/img/app-qr.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * M} ${n + 2 * M}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 2 * M}v${n + 2 * M}H0z"/><path d="${d}"/></svg>\n`);
const f = path.join(__dirname, '../mark1.html'), s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace(/(id="app-link" href=")[^"]*/, `$1${url}`)); console.log(n, url);
