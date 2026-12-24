import {M,K,O,C,H,styles,song,tune,loop,first,step,who,hummed} from './lib.mjs';
const [h,id]=hummed(),q=first(h,id);
for(const o of [{tighten:100},{swing:50},{push:120}]){const r=O.apply(h,[{op:'groove',tracks:['My tune'],...o}]);const z=r.project.patterns.filter(k=>k.track===id);console.log(JSON.stringify(o),z.length,z.map(k=>[k.id===q.id,k.by,k.notes.slice(0,5).map(n=>n.t).join(' '),K.kept(k,q,4).toFixed(2)].join(' | ')).join(' ; '), who(step(h,()=>r.project,'claude'),z.at(-1).id))}
const mv=(by,w)=>who(step(h,r=>M.setNotes(r,q.id,q.notes.map(m=>({...m,t:M.round(m.t+by)})).filter(m=>m.t<16)),w),q.id);
for(const by of [.02,.05,.1,.25,.5,1,4])console.log('my tune moved by',by,'by Claude ->',mv(by,'claude'));
// half and double time
const hd=f=>who(step(h,r=>M.setNotes(M.setPattern(r,q.id,{len:16*Math.max(f,1)}),q.id,q.notes.map(m=>({...m,t:m.t*f,l:m.l*f}))),'claude'),q.id);console.log('half time',hd(2),'double',hd(.5));
// straighten by the person on a hummed studio tune, retrack, unique, takes, split
const p=song('pop'),t=tune(p),s=first(p,t.id);const c=M.index(p).uses.get(s.id)[0];
let u=step(p,r=>M.uniqueClips(M.duplicateClips(r,[c.id],16)[0],[c.id]));console.log('own copy',u.patterns.filter(k=>k.track===t.id).map(k=>who(u,k.id)).join('; '));
const other=p.tracks.find(k=>k.kind==='notes'&&k.id!==t.id&&!['bass'].includes(k.role));let e=step(p,r=>M.retrackClips(r,[c.id],other.id));console.log('on',other.name,other.role,e.patterns.filter(k=>k.track===other.id&&k.by).map(k=>`${k.name} ${who(e,k.id)}`));
let e2=M.prepare({...h,...{}});const oth=h.tracks.find(k=>k.role==='chords'||k.role==='keys');let b=step(h,r=>M.retrackClips(r,[M.index(h).uses.get(q.id)[0].id],oth.id));const np=b.patterns.filter(k=>k.track===oth.id&&k.by);console.log('mine put on chords',np.map(k=>who(b,k.id)));
// Claude writes it anew with ops: list ops names
console.log(Object.keys(O.OPS).join(' '));
// save/open old song: strip by
const old=M.prepare(M.checked(JSON.parse(JSON.stringify(M.pack({...h,patterns:h.patterns.map(({by,...k})=>k)})))));console.log('old song, hummed before `by`:',who(old,q.id),'; Claude changes 1 note:',who(step(old,r=>M.setNotes(r,q.id,q.notes.map((m,i)=>i?m:{...m,n:m.n+2})),'claude'),q.id));
// borderline: Claude takes 45 % in each of three turns
let w=h;for(const k of [0,1,2,3])w=step(w,r=>M.setNotes(r,q.id,loop(w,q.id).notes.map(m=>m.t>=k*4&&m.t<k*4+4?{...m,n:m.n+[3,-2,5,-4,1][m.i%5],t:Math.floor(m.t)+[.5,.25,.75][m.i%3]}:m)),'claude');console.log('Claude rewrites bar after bar, four turns; kept of mine:',K.kept(loop(w,q.id),q,4).toFixed(2),'->',who(w,q.id));
