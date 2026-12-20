// Vinctus のページ
import './style.css';
import './proto.css';
import './planetes.css';
import './vinctus.css';
import { initBar } from './bar.js';
import { smoothScroll } from './flow.js';
import { playInView } from './clips.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
smoothScroll({ reduced });
initBar({ reduced });
playInView({ reduced });
