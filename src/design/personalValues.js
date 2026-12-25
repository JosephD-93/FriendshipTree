import {sectionId} from "./lifeSections.js";
export const VALUES_KEY="ft_personal_values_v1";
export function readValues(storage){
 const raw=storage.getItem(VALUES_KEY);
 if(raw===null)return [];
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.some(row=>!row||typeof row.id!=="string"||!row.id||typeof row.title!=="string"||typeof row.intention!=="string"||!Array.isArray(row.areas)))throw Error("Invalid saved values");
 if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error("Duplicate value identifiers");
 return rows;
}
export function saveValues(storage,rows){storage.setItem(VALUES_KEY,JSON.stringify(rows));return rows;}
export function makeValue({title,intention="",areas=[]},id=globalThis.crypto?.randomUUID?.()||"value-"+Date.now()+"-"+Math.random().toString(36).slice(2)){
 const name=String(title||"").trim().slice(0,100);
 if(!name)throw Error("Give the value a name");
 return {id,title:name,intention:String(intention||"").trim().slice(0,500),areas:[...new Set(areas.filter(area=>sectionId(area)))],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
}
export function updateValue(value,patch){return {...value,...patch,...(Object.hasOwn(patch,"areas")?{areas:[...new Set(patch.areas.filter(sectionId))]}:{}),id:value.id,updatedAt:new Date().toISOString()};}
// Confirm the stored record before clearing the draft. Some storage adapters
// can report an error after writing; read back first to avoid duplicates.
export function appendValue(storage,input){
 const value=makeValue(input),rows=readValues(storage);
 let failure;try{saveValues(storage,[...rows,value]);}catch(error){failure=error}
 const saved=readValues(storage);
 if(!saved.some(row=>row.id===value.id))throw failure||Error("Value was not saved. Your draft is still here.");
 return {value,rows:saved};
}
