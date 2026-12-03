// Pure merge rules: location assignments are edits, while imported history is additive.
export function canonical(value){
 if(value===null||typeof value!=="object")return JSON.stringify(value);
 if(Array.isArray(value))return "["+value.map(v=>canonical(v??null)).join(",")+"]";
 return "{"+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
}
const safeId=id=>typeof id==="string"&&id.length>0&&id.length<=512&&!["__proto__","constructor","prototype"].includes(id);
export function cleanPlace(p){
 if(!p||!safeId(p.id))throw Error("Invalid location ID");
 const {records,stats,homePeople,...value}=p;
 if(value.lat!==undefined&&(!Number.isFinite(value.lat)||Math.abs(value.lat)>90))throw Error("Invalid place latitude");
 if(value.lng!==undefined&&(!Number.isFinite(value.lng)||Math.abs(value.lng)>180))throw Error("Invalid place longitude");
 if(canonical(value).length>100000)throw Error("Location assignment too large");
 return value;
}
export function placeSnapshot(places){const result=new Map();for(const p of places){const value=cleanPlace(p);if(result.has(p.id))throw Error("Duplicate local location");result.set(p.id,value)}return result}
export function readAssignmentJournal(entries,seedId){
 const byKey=new Map(),known=new Set();
 for(const {id,value} of entries){
  if(!safeId(id)||known.has(id)||value?.version!==1||value.kind!=="location-assignments"||value.seedId!==seedId||!Array.isArray(value.changes)||value.changes.length>10000)throw Error("Invalid location assignment journal");
  known.add(id);const keys=new Set();
  for(const c of value.changes){
   if(!safeId(c?.key)||keys.has(c.key)||!Array.isArray(c.parents)||new Set(c.parents).size!==c.parents.length||c.parents.some(p=>!safeId(p)||p===id)||c.value!==null&&cleanPlace(c.value).id!==c.key)throw Error("Invalid location assignment change");
   keys.add(c.key);if(!byKey.has(c.key))byKey.set(c.key,new Map());byKey.get(c.key).set(id,c);
  }
 }
 const values=new Map(),heads=new Map(),conflicts=[];
 for(const [key,changes] of byKey){
  const used=new Set(),done=new Set(),visiting=new Set();
  function visit(id){if(done.has(id))return;if(visiting.has(id))throw Error("Cyclic location journal");const c=changes.get(id);if(!c)throw Error("Missing location assignment predecessor");visiting.add(id);for(const parent of c.parents){used.add(parent);visit(parent)}visiting.delete(id);done.add(id)}
  for(const id of changes.keys())visit(id);
  const tips=[...changes.keys()].filter(id=>!used.has(id)).sort(),v=changes.get(tips[0]).value;
  heads.set(key,tips);
  if(tips.some(id=>canonical(changes.get(id).value)!==canonical(v)))conflicts.push(key);else values.set(key,v);
 }
 return {values,heads,conflicts,known:[...known]};
}
export function planAssignments(local,journal,baseline={}){
 const conflicts=[...journal.conflicts],changes=[],patches=[];
 const keys=new Set([...local.keys(),...journal.values.keys(),...Object.keys(baseline)]);
 for(const key of keys){
  const l=local.get(key)??null,r=journal.values.get(key)??null,b=Object.hasOwn(baseline,key)?baseline[key]:undefined;
  const ls=canonical(l),rs=canonical(r);
  if(ls===rs)continue;
  if(!journal.values.has(key)){if(l!==null)changes.push({key,value:l,parents:[]});continue}
  if(b===undefined){if(l===null)patches.push({key,value:r});else if(r!==null)conflicts.push(key);else conflicts.push(key);continue}
  if(ls===b)patches.push({key,value:r});
  else if(rs===b)changes.push({key,value:l,parents:journal.heads.get(key)||[]});
  else conflicts.push(key);
 }
 return {changes,patches,conflicts:[...new Set(conflicts)]};
}
export const assignmentBaseline=journal=>Object.fromEntries([...journal.values].map(([k,v])=>[k,canonical(v)]));
export function applyAssignments(local,patches){const next=new Map(local);for(const p of patches){if(p.value===null)next.delete(p.key);else next.set(p.key,p.value)}return [...next.values()]}
export function chunkRecords(records,group,maxChars=750000){
 const groups=new Map();for(const r of records){const key=group(r);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
 const result=[];
 for(const [key,rows] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
  let part=[],size=0;
  for(const row of rows){const n=canonical(row).length+1;if(part.length&&size+n>maxChars){result.push({group:key,rows:part});part=[];size=0}part.push(row);size+=n}
  if(part.length)result.push({group:key,rows:part});
 }
 return result;
}
export async function packetHash(value){const bytes=new TextEncoder().encode(canonical(value));const digest=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("")}
export function validateBulk(value,seedId){
 if(value?.version!==1||value.seedId!==seedId||!["visits","routes","maps"].includes(value.kind)||!Array.isArray(value.rows)||value.rows.length>100000)throw Error("Invalid location data packet");
 const coordinate=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
 const day=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s);
 if(value.kind==="visits"&&value.rows.some(r=>!day(r?.day)||!safeId(r.placeId)||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end>1440||r.end<=r.start))throw Error("Invalid visit packet");
 if(value.kind==="routes"&&value.rows.some(r=>!day(r?.day)||!Array.isArray(r.points)||r.points.some(p=>!coordinate(p)||!Number.isFinite(p.t))))throw Error("Invalid route packet");
 if(value.kind==="maps"&&value.rows.some(r=>!safeId(r?.id)||!Array.isArray(r.features)||r.features.length>30000||r.features.some(f=>!Array.isArray(f?.points)||!f.points.length||f.points.some(p=>!coordinate(p)))))throw Error("Invalid offline map packet");
 return value;
}

// A cached checkpoint is only usable if the exact local revision still matches and every packet still exists remotely.
export function reusableBulkHashes(checkpoint,revision,remote,kind){
 if(!revision||checkpoint?.revision!==revision||!Array.isArray(checkpoint.hashes))return null;
 if(!checkpoint.hashes.every(h=>typeof h==="string"&&remote.get(h)?.some(entry=>entry.kind===kind)))return null;
 return checkpoint.hashes;
}
