const fs = require('fs'), [,, mode, where] = process.argv, l = JSON.parse(fs.readFileSync(`${__dirname}/matrix-${mode}.json`));
for (const o of l.filter(o => (!where || o.where === where) && (o.song || o.mix))) console.log(`${o.where.padEnd(6)} ${o.key.padEnd(26)} ${o.label}   | ${o.moved.filter(m => !/^(rest|focus)/.test(m)).join('; ').slice(0, 110)} | ${o.say.slice(0, 60)}`);
