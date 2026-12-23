import { study } from './study.js';

onmessage = ({ data: { left, right, ...how } }) => { try { postMessage({ guide: study(left, right, { ...how, step: at => postMessage({ at }) }) }); } catch (e) { postMessage({ bad: e.message || String(e) }); } };
