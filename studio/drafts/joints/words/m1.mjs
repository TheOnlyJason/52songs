import { S, M, STYLES, built, typed, hooks, linesOf, F, apply, words, clipOf } from './lib.mjs';
const lib = await import(`${S}/src/sounds/put.js`).catch(e => (console.log(e.message), {})); console.log(Object.keys(lib));
