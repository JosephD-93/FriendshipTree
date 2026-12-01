export function taskDelta(before,after){
 const old=new Map(before.map(t=>[t.id,t])),next=new Map(after.map(t=>[t.id,t]));
 return {upserts:after.filter(t=>JSON.stringify(old.get(t.id))!==JSON.stringify(t)),removals:before.filter(t=>!next.has(t.id)).map(t=>t.id)};
}
export function applyTaskDelta(tasks,{upserts,removals}){
 const removed=new Set(removals),map=new Map(tasks.filter(t=>!removed.has(t.id)).map(t=>[t.id,t]));
 for(const t of upserts)map.set(t.id,t);
 return [...map.values()];
}
