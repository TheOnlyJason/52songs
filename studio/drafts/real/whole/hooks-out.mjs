// node hooks-out.mjs DIR "25,30" "26,31" ... : a folder for each writer of hooks, with the lines of the set it gets
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { SET, told } from './set.mjs'; const [dir, ...groups] = process.argv.slice(2);
groups.forEach((g, i) => { const d = `${dir}/w${i + 1}`; mkdirSync(d, { recursive: true }); copyFileSync(new URL('set-hooks-task.md', import.meta.url), `${d}/task.md`); writeFileSync(`${d}/lines.txt`, g.split(',').map(n => told(SET[n - 1], n - 1).replace('for boombap', 'for boom bap')).join('\n\n') + '\n'); });
