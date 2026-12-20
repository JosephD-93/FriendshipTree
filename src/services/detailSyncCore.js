// Deliberately sync only user-edited text fields. Missing keys never mean deletion.
export const DETAIL_FIELDS=["label","contactName","phone","email","notes","birthday","address","homeLocation","personalColor","availabilitySchedule","availabilityAppearance","socialActivityPreferences","sharedIntentions"];
const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(id);
const eligible=n=>n?.id==="me"||n?.type==="friend"||n?.type==="hub";
const validValue=v=>typeof v==="string"&&v.length<=100000&&!/^data:image\//i.test(v);
const own=(o,k)=>Object.hasOwn(o,k);
export function detailSnapshot(nodes,ids=null){
  const allow=ids?new Set(ids):null;
  const entries=[];
  for(const n of nodes)if(eligible(n)&&validId(n.id)&&(!allow||allow.has(n.id)))for(const field of DETAIL_FIELDS){
    if(validValue(n[field]))entries.push([n.id+":"+field,n[field]]);
  }
  return Object.fromEntries(entries.sort(([a],[b])=>a.localeCompare(b)));
}
export function readDetailJournal(files,seedId,ids){
  const allowed=new Set(ids),byKey=new Map(),seen=new Set();
  if(files.length>500)throw Error("Details journal reached pilot safety limit");
  for(const {id,value:v} of files){
    if(!id||seen.has(id)||v?.version!==1||v.kind!=="detail-edit"||v.seedId!==seedId||!Array.isArray(v.changes)||!v.changes.length||v.changes.length>80000)throw Error("Invalid details change file");
    seen.add(id);const keys=new Set();
    for(const c of v.changes){
      const [node,field,...rest]=typeof c?.key==="string"?c.key.split(":"):[];
      if(rest.length||!allowed.has(node)||!DETAIL_FIELDS.includes(field)||!validValue(c.value)||keys.has(c.key)||!Array.isArray(c.parents)||c.parents.some(p=>typeof p!=="string"||p===id)||new Set(c.parents).size!==c.parents.length)throw Error("Invalid detail edit");
      keys.add(c.key);if(!byKey.has(c.key))byKey.set(c.key,new Map());byKey.get(c.key).set(id,c);
    }
  }
  const values=[],heads=[],conflicts=[];
  for(const [key,entries] of byKey){
    const consumed=new Set(),visiting=new Set(),visited=new Set();
    function visit(id){
      if(visited.has(id))return;if(visiting.has(id))throw Error("Cyclic details history");
      const c=entries.get(id);if(!c)throw Error("Missing details predecessor; retry sync");
      visiting.add(id);for(const p of c.parents){consumed.add(p);visit(p);}visiting.delete(id);visited.add(id);
    }
    for(const id of entries.keys())visit(id);
    const tips=[...entries.keys()].filter(id=>!consumed.has(id)).sort();
    const first=entries.get(tips[0]).value;
    heads.push([key,tips]);
    if(tips.some(id=>entries.get(id).value!==first))conflicts.push({key,versions:tips.map(id=>entries.get(id).value)});
    else values.push([key,first]);
  }
  return {values:Object.fromEntries(values),heads:Object.fromEntries(heads),conflicts,known:[...seen].sort()};
}
export function planDetails({nodes,ids,journal,baseline={},joining=false}){
  const local=detailSnapshot(nodes,ids),localIds=new Set(nodes.filter(eligible).map(n=>n.id));
  const conflicts=[...journal.conflicts],changes=[],patches=[];
  for(const key of new Set([...Object.keys(local),...Object.keys(journal.values)])){
    if(!localIds.has(key.split(":")[0]))continue;
    const l=local[key],r=journal.values[key],b=baseline[key],hasLocal=own(local,key),hasRemote=own(journal.values,key);
    if(joining){
      // First link explicitly adopts shared values. Unshared fields are published.
      if(hasRemote&&l!==r)patches.push({key,value:r,previous:l});
      else if(!hasRemote&&hasLocal)changes.push({key,value:l,parents:[]});
      continue;
    }
    if(l===r)continue;
    if(!hasRemote){if(hasLocal&&!own(baseline,key))changes.push({key,value:l,parents:[]});continue;}
    if(!hasLocal){if(!own(baseline,key)||r!==b)patches.push({key,value:r,previous:l});continue;}
    if(!own(baseline,key)){
      // Newly shared field: don't assume either different value is authoritative.
      conflicts.push({key,local:l,remote:r});continue;
    }
    if(l===b)patches.push({key,value:r,previous:l});
    else if(r===b)changes.push({key,value:l,parents:journal.heads[key]});
    else conflicts.push({key,local:l,remote:r});
  }
  return {conflicts,changes,patches};
}
export function applyDetailPatches(nodes,patches){
  const byId=new Map();for(const {key,value,previous} of patches){const [id,field]=key.split(":");if(!DETAIL_FIELDS.includes(field)||!validValue(value))throw Error("Invalid detail patch");if(!byId.has(id))byId.set(id,[]);byId.get(id).push({field,value,previous});}
  return nodes.map(n=>{
    const updates=byId.get(n.id);if(!updates)return n;
    const next={...n};for(const u of updates){if((validValue(n[u.field])?n[u.field]:undefined)!==u.previous)throw Error("Local detail changed during sync");next[u.field]=u.value;}return next;
  });
}
