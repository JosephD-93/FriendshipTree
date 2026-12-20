import {cleanFaceTags} from "../design/photoAttendance.js";
const idOK=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,200}$/.test(s),stampOK=s=>Number.isSafeInteger(s)&&s>=0&&s<=8640000000000000;
const keys=["date","journalTimeSource","originalCaptureDate","photoCaptureOffset","photoGpsLat","photoGpsLng","photoLocationEvidence"];
const detailsOnly=value=>Object.fromEntries(keys.filter(k=>typeof value?.[k]==="string"&&value[k].length<=1000).map(k=>[k,value[k]]));
function choose(a,b){if(!a)return b;if(!b)return a;return a.at!==b.at?(a.at>b.at?a:b):JSON.stringify(a)>=JSON.stringify(b)?a:b;}
export function cleanPhotoEdits(value){
 const tags=new Map();for(const t of Array.isArray(value?.tags)?value.tags.slice(0,2000):[]){if(!idOK(t?.personId)||typeof t.present!=="boolean"||!stampOK(t.at))continue;const face=cleanFaceTags([t])[0],op={personId:t.personId,present:t.present,at:t.at,...(t.present&&face?{x:face.x,y:face.y}:{})};tags.set(t.personId,choose(tags.get(t.personId),op));}
 const d=value?.details,details=d&&stampOK(d.at)?{at:d.at,fields:detailsOnly(d.fields)}:null;
 return {tags:[...tags.values()].sort((a,b)=>a.personId.localeCompare(b.personId)),details};
}
export const hasPhotoEdits=value=>{const s=cleanPhotoEdits(value);return s.tags.length>0||!!s.details;};
export function mergePhotoEdits(a,b){a=cleanPhotoEdits(a);b=cleanPhotoEdits(b);return cleanPhotoEdits({tags:[...a.tags,...b.tags],details:choose(a.details,b.details)});}
export const samePhotoEdits=(a,b)=>JSON.stringify(cleanPhotoEdits(a))===JSON.stringify(cleanPhotoEdits(b));
export function applyPhotoEdits(record,incoming){
 const edits=mergePhotoEdits(record.photoEdits,incoming),ids=new Set(record.taggedNodeIds||[]),marks=new Map(cleanFaceTags(record.faceTags).map(f=>[f.personId,f]));
 for(const op of edits.tags){if(op.present){ids.add(op.personId);if(Number.isFinite(op.x)&&Number.isFinite(op.y))marks.set(op.personId,{personId:op.personId,x:op.x,y:op.y});else marks.delete(op.personId);}else{ids.delete(op.personId);marks.delete(op.personId);}}
 return {...record,...(edits.details?.fields||{}),taggedNodeIds:[...ids],faceTags:[...marks.values()].filter(f=>ids.has(f.personId)),...(hasPhotoEdits(edits)?{photoEdits:edits}:{})};
}
export function editPhotoRecord(record,nextIds,nextFaces,details,now=Date.now()){
 const oldIds=new Set((record.taggedNodeIds||[]).filter(idOK)),ids=new Set((nextIds||[]).filter(idOK)),oldMarks=new Map(cleanFaceTags(record.faceTags).map(t=>[t.personId,t])),marks=new Map(cleanFaceTags(Array.isArray(nextFaces)?nextFaces:record.faceTags,[...ids]).map(t=>[t.personId,t]));
 const previous=cleanPhotoEdits(record.photoEdits),at=Math.max(now,(previous.details?.at||0)+1,...previous.tags.map(t=>t.at+1)),ops=new Map(previous.tags.map(t=>[t.personId,t]));
 for(const id of new Set([...oldIds,...ids])){const before=oldMarks.get(id),after=marks.get(id),present=ids.has(id),changed=oldIds.has(id)!==present||JSON.stringify(before)!==JSON.stringify(after);if(changed||!ops.has(id)&&present)ops.set(id,{personId:id,present,at:changed?at:0,...(present&&after?{x:after.x,y:after.y}:{})});}
 const d=details?{at,fields:detailsOnly({...record,...details})}:previous.details;
 return applyPhotoEdits({...record,taggedNodeIds:[...ids],faceTags:[...marks.values()]},{tags:[...ops.values()],details:d});
}
export async function photoEditPacket(refId,edits){const value={version:1,refId,edits:cleanPhotoEdits(edits)};const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value)));return {value,name:"photo-edit-"+refId+"-"+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("")+".json"};}
export async function validatePhotoEditPacket(value,name){if(value?.version!==1||!/^sha256-[a-f0-9]{64}$/.test(value.refId)||!hasPhotoEdits(value.edits))throw Error("Invalid photo metadata revision");const packet=await photoEditPacket(value.refId,value.edits);if(packet.name!==name)throw Error("Photo metadata revision identity mismatch");return packet.value;}
