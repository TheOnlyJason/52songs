const { lab, tokens } = require('./lab.cjs');
(async () => {
  const l = await lab(), { page } = l;
  const r = await l.wish('this is boring', { answer: 'x' });
  l.write('p-boring-w1.txt', l.prompt(r)); const s = l.prompt(r); console.log('chars', s.length, 'tokens about', tokens(s), 'turns', r.turns.map(t => [t.role, t.content.length, tokens(t.content)]), 'tools', JSON.stringify(r.tools).length);
  await l.shot('chat-first.png'); console.log(await l.chat()); console.log('errors', l.errors); await l.close();
})();
