// Faults for the trials of the Mix Doctor: {name, week, kinds: what it has to find ('?kind': may find), ops: operations of ops.js, vol: {track: dB}, row: [track, drum, dB]}. No kinds: a good or slightly changed mix, it has to stay quiet.
const L=[],a=(name,week,kinds,x)=>L.push({name,week,kinds,...x}), eq=(tracks,kind,hz,db,q)=>({op:'eq',tracks,kind,hz,db,...(q?{q}:{})}), lv=(tracks,db,bars)=>({op:'level',tracks,db,bars});
a('w01','01',[],{}); a('w12','12',[],{});
// clash
a('12-clash-oct','12',['?clash'],{ops:[{op:'transpose',tracks:'Sub bass',by:-12}]}); a('12-clash-oct+3','12',['clash'],{ops:[{op:'transpose',tracks:'Sub bass',by:-12}],vol:{sub:3}}); a('12-clash-10','12',['?clash'],{ops:[{op:'transpose',tracks:'Sub bass',by:-10}]});
a('01-clash-bass4','01',['clash'],{vol:{bass:4}}); a('01-clash-bass8','01',['clash'],{vol:{bass:8}}); a('01-clash-kick6','01',['clash'],{row:['drums',0,-6]}); a('01-clash-kick10','01',['clash'],{row:['drums',0,-10]}); a('01-clash-eq','01',['clash'],{ops:[eq('Bass','bell',65,9,1)]});
// masked lead
for(const d of [4,8,12,16]) { a(`01-lead-${d}`,'01',d>4?['masked']:['?masked'],{vol:{vocal:-d}}); a(`12-lead-${d}`,'12',d>4?['masked']:['?masked'],{vol:{vocal:-d}}); }
a('01-lead-lp700','01',['masked'],{ops:[eq('Lead vocal','high cut',700)]}); a('01-lead-lp1500','01',['?masked'],{ops:[eq('Lead vocal','high cut',1500)]}); a('12-lead-lp300','12',['masked'],{ops:[eq('Hummed vocal','high cut',300)]}); a('01-guitar+10','01',['masked'],{vol:{guitar:10}}); a('12-box+10','12',['masked'],{vol:{box:10}});
// lift
for(const d of [3,6]) for (const [w,v] of [['01','Verse 1, Verse 2'],['12','Verse 1, Verse 2']]) a(`${w}-verse+${d}`,w,d>3||w==='12'?['lift']:['?lift'],{ops:[lv('all',Math.min(d,4),v),...(d>4?[lv('all',-(d-4),'Chorus 1, Chorus 2, Chorus 3')]:[])]});
a('01-hook-5','01',['lift'],{ops:[lv('all',-5,'choruses')]}); a('12-hook-4','12',['lift'],{ops:[lv('all',-4,'choruses')]});
// nobody hears it
for(const [w,t,d] of [['01','guitar',24],['01','gang',18],['01','bass',24],['01','pad',12],['12','piano',18],['12','bell',24],['12','pad',26],['12','mum',24]]) a(`${w}-lost-${t}`,w,['lost'],{vol:{[t]:-d},lost:t});
// one section out of line
for(const [w,n,d] of [['01','Verse 2',4],['01','Chorus 2',-5],['01','Bridge',4],['12','Verse 2',-6],['12','Chorus 2',-4],['12','Pre-Chorus 1',4],['01','Verse 1',4]]) a(`${w}-jump-${n.replace(/\W/g,'')}${d}`,w,[n==='Bridge'?'?jump':'jump'],{ops:[lv('all',d,n)]});
// limiter
a('01-all+7','01',['limiter'],{ops:[],vol:Object.fromEntries('vocal harmony gang answer guitar pad bass drums fx'.split(' ').map(i=>[i,7]))}); a('12-all+8','12',['limiter'],{vol:Object.fromEntries('mum vocal box bell piano pad sub drums clock phone'.split(' ').map(i=>[i,8]))}); a('12-sub+12','12',['limiter'],{vol:{sub:12}}); a('01-drums+10','01',['limiter'],{vol:{drums:10}});
// mud, harsh, dull, rumble, stereo
a('01-mud10','01',['mud'],{ops:[eq('Guitars','bell',300,12,.8)]}); a('12-mud-pad','12',['mud'],{ops:[eq('Soft pad','bell',300,15,.8)]}); a('12-mud-piano','12',['mud'],{ops:[eq('Piano','bell',330,16,.8)]}); a('01-mud-pad','01',['mud'],{ops:[eq('Synth chords','bell',300,18,.7)],vol:{pad:12}});
a('01-harsh','01',['harsh'],{ops:[eq('Guitars','bell',3500,15,.8)]}); a('12-harsh','12',['harsh'],{ops:[eq('Music box','bell',3500,15,.7)]}); a('01-harsh-drums','01',['harsh'],{ops:[eq('Drums','high shelf',5000,14)]});
a('01-dull','01',['dull'],{ops:[eq('all','high cut',1400)]}); a('12-dull','12',['dull'],{ops:[eq('all','high cut',1200)]}); a('01-dull-shelf','01',['dull'],{ops:[eq('all','high shelf',2000,-14)]});
a('01-rumble','01',['rumble'],{ops:[eq('Drums','low shelf',35,18)]}); a('12-rumble','12',['rumble'],{ops:[{op:'transpose',tracks:'Soft pad',by:-36}],vol:{pad:8}});
a('01-pan','01',['lopsided'],{ops:[{op:'pan',tracks:'Guitars',to:-100},{op:'pan',tracks:'Bass',to:-70}]}); a('12-pan','12',['lopsided'],{ops:[{op:'pan',tracks:'all',to:60}]}); a('12-pan-sub','12',['lopsided'],{ops:[{op:'pan',tracks:'Sub bass',to:80}]});
// mild
a('01-mild1','01',[],{ops:[lv('Guitars',1.5),lv('Bass',-1.5),lv('Drums',1),eq('Bass','bell',100,2)]}); a('12-mild1','12',[],{ops:[lv('Music box',1.5),lv('Sub bass',1),lv('Hummed vocal',-1)]}); a('01-mild2','01',[],{ops:[lv('Lead vocal',-1.5),eq('Guitars','bell',300,3),{op:'pan',tracks:'Guitars',to:15}]}); a('12-mild2','12',[],{ops:[eq('Piano','bell',300,3),lv('Soft pad',2),{op:'pan',tracks:'Piano',to:-20},{op:'duck',tracks:'Sub bass',by:'Soft drums: Kick',db:4,ms:150}]}); a('01-mild3','01',[],{ops:[lv('all',-3),eq('Lead vocal','high shelf',6000,2)]}); a('12-mild3','12',[],{ops:[lv('all',2),lv('Hummed vocal',1)]});
// several at once
a('01-two-a','01',['clash','masked'],{vol:{bass:6,vocal:-14}}); a('01-two-b','01',['?lift','mud'],{ops:[lv('all',4,'Verse 1, Verse 2'),lv('all',-1.5,'choruses'),eq('Guitars','bell',300,13,.8)]}); a('12-two-a','12',['masked','lopsided'],{ops:[{op:'pan',tracks:'Music box',to:-100},{op:'pan',tracks:'Sub bass',to:-60}],vol:{vocal:-10}}); a('12-two-b','12',['clash','harsh'],{ops:[{op:'transpose',tracks:'Sub bass',by:-12},eq('Music box','bell',3500,15,.7)],vol:{sub:3}}); a('12-three','12',['limiter','lift','lost'],{ops:[lv('all',4,'Verse 1, Verse 2')],vol:{...Object.fromEntries('vocal box bell piano sub drums phone mum'.split(' ').map(i=>[i,8])),pad:-24}}); a('01-three','01',['dull','lost','lopsided'],{ops:[eq('all','high cut',1300),{op:'pan',tracks:'all',to:55}],vol:{gang:-20}});
// many small changes at random: still a good mix
{ let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 * 2 - 1; }, ids = { '01': 'vocal harmony gang answer guitar pad bass drums fx'.split(' '), 12: 'mum vocal box bell piano pad sub drums clock phone'.split(' ') }, names = { '01': ['Guitars', 'Synth chords', 'Synth answer', 'Lead vocal'], 12: ['Piano', 'Soft pad', 'Music box', 'Box melody'] };
  for (const w of ['01', '12']) for (let k = 0; k < 4; k++) a(`${w}-around${k}`, w, [], { vol: Object.fromEntries(ids[w].map(i => [i, Math.round(rnd() * 10) / 10])), ops: names[w].flatMap(t => [eq(t, 'bell', Math.round(500 * 4 ** rnd()), Math.round(rnd() * 5) / 2 || 1), { op: 'pan', tracks: t, to: Math.round(rnd() * 15) }]) }); }
module.exports = { cases: L };
