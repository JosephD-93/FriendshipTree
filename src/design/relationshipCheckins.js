export const CHECKINS_KEY="ft_relationship_checkins_v1";
export const CHECKIN_AREAS=[["closeness","Closeness"],["trust","Trust"],["reciprocity","Reciprocity"],["direction","Direction"]];
export const CHECKIN_OPTIONS=[["low","Not much"],["mixed","Mixed / unsure"],["high","Positive"]];
export function readCheckins(storage){
 const raw=storage.getItem(CHECKINS_KEY);
 if(raw===null)return [];
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.some(row=>!row||typeof row.id!=="string"||!row.id||typeof row.personId!=="string"||!row.personId||typeof row.createdAt!=="string"||!row.answers||typeof row.answers!=="object"||Array.isArray(row.answers)))throw Error("Invalid relationship check-in history");
 if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error("Duplicate check-in identifiers");
 return rows;
}
export function saveCheckins(storage,rows){storage.setItem(CHECKINS_KEY,JSON.stringify(rows));return rows;}
export function makeCheckin({personId,answers={},note=""},id=globalThis.crypto?.randomUUID?.()||"checkin-"+Date.now()+"-"+Math.random().toString(36).slice(2)){
 if(typeof personId!=="string"||!personId)throw Error("A person is required");
 const allowed=new Set(CHECKIN_AREAS.map(([key])=>key)),choices=new Set(CHECKIN_OPTIONS.map(([key])=>key));
 const clean=Object.fromEntries(Object.entries(answers).filter(([key,value])=>allowed.has(key)&&choices.has(value)));
 if(!Object.keys(clean).length&&!String(note).trim())throw Error("Add a thought or select an answer");
 return {id,personId,answers:clean,note:String(note).trim().slice(0,1000),createdAt:new Date().toISOString()};
}
export function checkinsForPerson(rows,personId){return rows.filter(row=>row.personId===String(personId)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
