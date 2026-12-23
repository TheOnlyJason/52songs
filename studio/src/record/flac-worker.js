import { flac } from './flac.js';
onmessage = ({ data }) => { const out = flac(data.channels, data.rate, data.bits, p => postMessage({ progress: p })); postMessage({ bytes: out.buffer }, [out.buffer]); };
