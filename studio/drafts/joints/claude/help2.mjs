import { HELP, OPS, prompt } from './base.mjs';
for (const k of ['effect','fade','move','group','solo','colour','arrange']) console.log(k, '=>', HELP[k], '\n'); console.log(Object.keys(OPS).length, prompt.standing().length);
