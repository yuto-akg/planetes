import './style.css';
import './proto.css';
import './mark0.css';
import { initBar } from './bar.js';

initBar({ reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
