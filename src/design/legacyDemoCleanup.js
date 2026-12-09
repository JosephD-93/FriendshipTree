const friends={
imogen:[["Weekend trip",150],["Long catch-up call",80],["Gig together",100]],
james_f:[["Dinner out",90],["Helped me move",120],["Texted",10]],
simon:[["Rehearsal",60],["Post-show drinks",80]],
gemma:[["Coffee",40]],lauren:[["WhatsApp",5]],
sister:[["Family dinner",80],["Long phone call",60]],
mum:[["Sunday call",50],["Visit home",150]],
dad:[["Watched the game",80],["Visit home",150]],
hayley:[["Bouldering — 2hrs",100],["Bouldering comp",120],["Post-climb coffee",40]]
};
const dimensions={
creativity:[["Digital / Code","Worked on FriendTree app",4],["Design","Made an infographic",3],["Visual Art","Quick sketch session",2]],
knowledge:[["Documentaries","Planet Earth III ep 4",2],["Deep Dives","Organic chemistry reading",4],["Podcasts / Audio","Huberman Lab — sleep",2]],
health:[["Climbing","Bouldering — 2hrs",5],["Climbing","Top rope with Hayley",5],["Cardio / Running","5k run — 26 mins",4]],
growth:[["Reflection / Journal","Weekly review",3],["Applied a Lesson","Used Atomic Habits tip",5]],
social:[["Night out","Dinner with Imogen",4],["Coffee / catch-up","Coffee with James",3],["Check in on someone","Called Mum",2]]
};
const legacy=(r,keys)=>r&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k))&&typeof r.date==="string"&&/^\d{1,2} [A-Za-z]{3}$/.test(r.date);
export function legacyCandidates(nodes,dims){
 const out=[];
 for(const n of nodes) (n.interactionLog||[]).forEach((r,i)=>{if(legacy(r,["label","pts","date"])&&friends[n.id]?.some(([l,p])=>r.label===l&&r.pts===p))out.push({key:JSON.stringify(["person",n.id,i,r]),kind:"person",id:n.id,index:i,record:r,label:n.label+": "+r.label+" ("+r.date+")"});});
 for(const [id,d] of Object.entries(dims)) (d.log||[]).forEach((r,i)=>{if(legacy(r,["category","note","pts","date"])&&dimensions[id]?.some(([c,n,p])=>r.category===c&&r.note===n&&r.pts===p))out.push({key:JSON.stringify(["dimension",id,i,r]),kind:"dimension",id,index:i,record:r,label:(d.label||id)+": "+r.note+" ("+r.date+")"});});
 return out;
}
export function cleanLegacy(nodes,dims,selected){
 const chosen=legacyCandidates(nodes,dims).filter(c=>selected.includes(c.key));
 const nextNodes=nodes.map(n=>{const rows=chosen.filter(c=>c.kind==="person"&&c.id===n.id);if(!rows.length)return n;const log=n.interactionLog.filter((_,i)=>!rows.some(c=>c.index===i));return {...n,interactionLog:log,interactionScore:0,prevScore:0,scoreHistory:[]};});
 const nextDims={...dims};for(const [id,d] of Object.entries(dims)){const rows=chosen.filter(c=>c.kind==="dimension"&&c.id===id);if(!rows.length)continue;nextDims[id]={...d,log:d.log.filter((_,i)=>!rows.some(c=>c.index===i)),weeklyScore:0,health:0};}
 return {nodes:nextNodes,dimensions:nextDims,count:chosen.length};
}
