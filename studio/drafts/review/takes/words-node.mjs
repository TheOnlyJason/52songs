// The page Words without a page: a stand-in for Claude writes lines that name their place, and the real Whole (words/whole.js) puts them onto the songs of the page
import { SRC, SONGS } from './node-page.mjs'; import fs from 'node:fs';
const S = process.env.SRC || SRC, json = f => JSON.parse(fs.readFileSync(f)); let play = null;
globalThis.window = { claude: { use: async name => name === 'sample' ? Object.assign(async (turns, o = {}) => play(turns.at(-1).content, o), { limits: async () => ({ modelTiers: ['quick', 'complex'] }) }) : null } }; globalThis.navigator ??= { platform: '' };
export const M = await import(S + 'model.js'), { apply } = await import(S + 'ops.js'), { linesOf } = await import(S + 'score.js'), F = await import(S + 'words/fit.js'), W = await import(S + 'words/song.js'), { Whole } = await import(S + 'words/whole.js'), { learn, many, spoken } = await import(S + 'words/sound.js'), { STYLES, build } = await import(S + 'rack/styles.js'), arrange = await import(S + 'arrange/op.js'), sounds = await import(S + 'sounds/index.js'), { FORMS } = await import(S + 'arrange/forms.js');
sounds.load(json(S + 'sounds/library.json')); learn(fs.readFileSync(S + 'words/table.txt', 'utf8')); arrange.install();
export const song = (style, form = 'pop', turn = 0) => M.prepare(apply(build({ style, title: 'New song', turn, week: 'o1234567' }), [{ op: 'arrange', form }]).project), lead = p => (p.tracks.find(t => t.role === 'vocal') || p.tracks.find(t => t.role === 'lead')).id;
export const bare = p => M.prepare({ ...p, patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map(({ w, br, sp, ...n }) => n) })) });
/** an app with a song in it, and the card of the page Words */
export function desk(p) {
  const model = new M.Model(); model.load(p); const said = [], app = { model, state: { week: p.week }, get project() { return model.project; }, readOnly: false, say: t => said.push(t), announce() {}, set() {}, edit: (label, fn, o) => model.edit(label, fn, o), player: { playing: true }, do: { song: { later() {} } } };
  const sheet = { app, singer: null, sectionOf: F.sectionOf, draw() {}, leave() {}, page: {}, claude: true }; Object.defineProperty(sheet, 'singer', { get: () => model.project.tracks.find(t => t.id === lead(p)) }); const whole = sheet.whole = new Whole(sheet); return { app, model, sheet, whole, said };
}
export const claude = fn => { play = fn; };
export const plan = p => W.planOf(p, lead(p));
/** what is sung, section by section: [{name, lines: [{text, n, has}]}] */
export const sung = p => p.sections.map((s, i) => ({ name: s.name, lines: linesOf(p, 0, Infinity, { track: lead(p), tune: true }).filter(l => F.sectionOf(p, l) === i && (l.syl.length > 1 || l.text)).map(l => ({ text: l.text, notes: l.notes.length, free: l.syl.filter(x => !x.w).length })) }));
