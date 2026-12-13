// PLANETES のページ：Mark の比較、生まれるまで、なぜコンパスなのか
import './style.css';
import './proto.css';
import './planetes.css';
import { initBar } from './bar.js';
import { smoothScroll, revealWords } from './flow.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
smoothScroll({ reduced });
initBar({ reduced });
revealWords({ reduced });
