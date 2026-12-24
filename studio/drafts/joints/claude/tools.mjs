import { turn, prompt, sounds, HELP } from './base.mjs'; import * as X from './songs.mjs';
const t = new turn.Turn(X.one, { on() {}, sounds: sounds.find, note: s => s, render: async () => ({}), press: () => ({}), before: X.one, other: X.one });
for (const x of t.tools()) console.log(x.name, 'description', x.description.length, 'bytes', Buffer.byteLength(x.description), 'schema', JSON.stringify(x.inputSchema).length);
console.log('standing', prompt.standing().length, 'help', Object.values(HELP).join('\n').length, 'arrange', HELP.arrange.length, 'effect', HELP.effect.length);
