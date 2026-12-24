import {M,K,O,H,styles,song,tune,loop,first,step,who,hummed} from './lib.mjs';
const MINE=[[0,60],[1.5,64],[2.5,67],[4,65],[5.5,64],[6.5,60],[8,62],[9.5,65],[10.5,69],[12,67]];
const count=(name,want,fn)=>{const l=styles.map(s=>[s,fn(song(s))]);const bad=l.filter(([,w])=>w!==want);console.log(`${name}: want ${want}; wrong in ${bad.length} of ${l.length}`,bad.slice(0,3).map(x=>x.join(' = ')).join('; '))};
const draw=(p,id,l)=>{for(const[t,n]of l)p=step(p,r=>M.addNote(r,id,{t,n,l:0.5})[0]);return p};
count('A own tune drawn note by note in a new loop','me',p=>{const t=tune(p).id;let id;p=step(p,r=>{let q;[q,id]=M.addPattern(r,t,16,'New');return M.addClip(q,id,16)[0]});return who(draw(p,id,MINE),id)});
count('B all notes deleted, own ones drawn','me',p=>{const q=first(p,tune(p).id);p=step(p,r=>M.removeNotes(r,q.id,new Set(q.notes.map(m=>m.i))));return who(draw(p,q.id,MINE),q.id)});
count('C replaced one note at a time by own ones','me',p=>{const q=first(p,tune(p).id);for(let k=0;k<Math.max(q.notes.length,MINE.length);k++)p=step(p,r=>{const now=loop(r,q.id).notes;let l=now.filter(m=>m.i!==q.notes[k]?.i);if(MINE[k])l=[...l,{t:MINE[k][0],n:MINE[k][1],l:.5,i:1000+k}];return M.setNotes(r,q.id,l)});return who(p,q.id)});
count('F whole studio tune dragged an eighth later','studio, changed',p=>{const q=first(p,tune(p).id);p=step(p,r=>M.setNotes(r,q.id,q.notes.map(m=>({...m,t:m.t+.5})).filter(m=>m.t<q.len)));return who(p,q.id)});
count('F2 a 16th later','studio, changed',p=>{const q=first(p,tune(p).id);p=step(p,r=>M.setNotes(r,q.id,q.notes.map(m=>({...m,t:m.t+.25})).filter(m=>m.t<q.len)));return who(p,q.id)});
count('G swing 60 % by Claude on the studio tune','studio',p=>{const t=tune(p),q=first(p,t.id);const r=O.apply(p,[{op:'groove',tracks:[t.name],swing:60}]);return who(step(p,()=>r.project,'claude'),q.id)});
const [h,id]=hummed(), q=first(h,id);
for(const o of [{tighten:100},{tighten:50},{loosen:12},{swing:50},{push:30}]){try{const r=O.apply(h,[{op:'groove',tracks:['My tune'],...o}]);const z=step(h,()=>r.project,'claude');console.log('D my hummed tune, Claude:',JSON.stringify(o),'->',z.patterns.filter(k=>k.track===id).map(k=>`${k.name}: ${who(z,k.id)}`).join('; '))}catch(e){console.log(o,e.message)}}
for(const k of ['transpose','restyle'])0;
