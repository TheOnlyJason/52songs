import { readFileSync } from 'fs';
const S='/home/user/52songs/studio/src/';
export const M=await import(S+'model.js'), K=await import(S+'maker.js'), {STYLES,build:starter}=await import(S+'rack/styles.js'), {SEEDS}=await import(S+'rack/seeds.js'), L=await import(S+'sounds/library.js'), O=await import(S+'ops.js'), C=await import(S+'ghost/compose.js'), H=await import(S+'ghost/hooks.js');
L.load(JSON.parse(readFileSync(S+'sounds/library.json')));
export const styles=STYLES.filter(s=>SEEDS[s.id]).map(s=>s.id), song=(style,turn=0)=>M.prepare(starter({style,turn}));
export const tune=p=>p.tracks.find(t=>['lead','vocal'].includes(t.role)&&t.kind==='notes');
export const loop=(p,id)=>M.index(p).pats.get(id), first=(p,t)=>p.patterns.find(q=>q.track===t&&q.notes.length&&M.index(p).uses.get(q.id)?.length);
export const step=(p,fn,who='me')=>M.prepare(K.credited(p,fn(p),who));
export const who=(p,id)=>{const m=K.makerOf(loop(p,id));return m?`${m.who}${m.changed?', changed':''}`:'nobody'};
const HUM=[[0.04,67,1],[1.07,71,.5],[1.46,74,.5],[2.05,71,1.4],[3.44,72,.5],[4.06,69,1],[5.05,67,.5],[5.55,66,.5],[6.06,67,2],[8.05,67,1],[9.06,71,.5],[9.45,74,.5],[10.06,76,1.4],[11.45,74,.5],[12.05,71,1],[13.06,69,1],[14.05,67,1.9]].map(([t,n,l],i)=>({t,n,l,v:1,i}));
export function hummed(){let p=M.emptySong({week:'ogwtest0001',title:'H',bpm:92,key:'G major',bars:4});const r=C.addPart(p,'melody',{from:0,to:16,way:0}),id=r.track;p=M.removeClips(r.project,M.index(r.project).lanes.get(id).map(c=>c.id));p={...p,patterns:[],tracks:p.tracks.map(t=>({...t,name:'My tune',role:'lead'}))};p=C.lay(p,id,HUM,0,16,'My tune')[0];for(const k of['chords','bass','drums'])p=C.addPart(p,k,{from:0,to:16,way:0}).project;return[M.prepare({...p,patterns:p.patterns.map(q=>q.track===id?K.signed(q,'me'):q)}),id]}
