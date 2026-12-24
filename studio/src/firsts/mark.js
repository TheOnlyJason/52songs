import { build } from '../rack/styles.js';

/** changes whenever a style is built in another way */
export async function markOf(style) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(build({ style, week: '01' })))); return [...new Uint8Array(h).slice(0, 6)].map(x => x.toString(16).padStart(2, '0')).join(''); }
