// Only independent descriptive fields can merge across concurrently edited
// records. Everything else is one atomic group (including schedule, status,
// awards, linked people and dependent fields). A deletion vs edit is a conflict.
const obj=v=>v&&Object.getPrototypeOf(v)===Object.prototype;
export function mergeIndependentFields(collection,{base,local,remote},equal){
 if(!obj(base)||!obj(local)||!obj(remote)||!equal(base.id,local.id)||!equal(base.id,remote.id))return null;
 const fields=collection==="tasks"?["text","notes"]:collection==="events"?["title","notes"]:[];
 if(!fields.length)return null;
 const keys=new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)]);
 if([...keys].some(k=>["__proto__","constructor","prototype"].includes(k)))return null;
 // Reject unknown non-string descriptive values rather than mixing schemas.
 for(const key of fields)if([base,local,remote].some(x=>Object.hasOwn(x,key)&&x[key]!==null&&typeof x[key]!=="string"))return null;
 const pick=(r,ks)=>Object.fromEntries(ks.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]]));
 const groups=[...fields.map(k=>[k]),[...keys].filter(k=>!fields.includes(k))],out={};
 for(const group of groups){
  const b=pick(base,group),l=pick(local,group),r=pick(remote,group);
  const chosen=equal(l,r)?l:equal(l,b)?r:equal(r,b)?l:null;
  if(chosen===null)return null;
  Object.assign(out,chosen);
 }
 return out;
}
