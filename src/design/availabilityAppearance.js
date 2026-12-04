import {personColor,TYPES} from "./availabilityModel.js";
const hex=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:null;
const opacity=(v,fallback)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):fallback;
const defaults={busy:{color:"#111111",opacity:75},free:{color:"#43875c",opacity:30},join:{color:"#d99a23",opacity:49}};
export const STARTER_REASONS=[
 {id:"work",kind:"busy",label:"Work",color:null,opacity:null},
 {id:"appointment",kind:"busy",label:"Appointment",color:null,opacity:null},
 {id:"family",kind:"busy",label:"Family commitment",color:null,opacity:null},
 {id:"travel",kind:"busy",label:"Travel",color:null,opacity:null},
 {id:"climbing",kind:"join",label:"Climbing",color:null,opacity:null},
 {id:"gym",kind:"join",label:"Gym",color:null,opacity:null},
 {id:"walk",kind:"join",label:"Walk",color:null,opacity:null}
];
export function readAvailabilityAppearance(raw){
 let value;
 try{value=typeof raw==="string"?JSON.parse(raw):raw;}catch{value=null;}
 const types=Object.fromEntries(Object.keys(TYPES).map(kind=>{
  const d=defaults[kind],x=value?.types?.[kind];
  return [kind,{color:x&&Object.hasOwn(x,"color")?(x.color===null?null:hex(x.color)||d.color):d.color,opacity:opacity(x?.opacity,d.opacity)}];
 }));
 const seen=new Set(),reasons=[];
 for(const r of (Array.isArray(value?.reasons)?value.reasons:STARTER_REASONS)){
  if(!r||typeof r.id!=="string"||!r.id||r.id.length>100||seen.has(r.id)||!Object.hasOwn(TYPES,r.kind)||typeof r.label!=="string"||!r.label.trim())continue;
  seen.add(r.id);reasons.push({id:r.id,kind:r.kind,label:r.label.trim().slice(0,80),color:hex(r.color),opacity:r.opacity===null?null:opacity(r.opacity,null),archived:r.archived===true});
  if(reasons.length>=100)break;
 }
 return {types,reasons};
}
export function reasonFor(rule,catalog){
 return catalog.reasons.find(r=>r.id===rule?.reasonId&&r.kind===rule.kind)||null;
}
// Inherited subcategories use a stable tint of the parent colour, not independent defaults.
export function reasonTint(color,id){
 let hash=0;for(const c of String(id||""))hash=(hash*31+c.charCodeAt(0))>>>0;
 const amount=[0.08,0.16,0.24,0.32,0.40][hash%5];
 return "#"+[1,3,5].map(i=>Math.round(parseInt(color.slice(i,i+2),16)*(1-amount)+255*amount).toString(16).padStart(2,"0")).join("");
}
export function updateAvailabilityGroup(catalog,kind,style,{allOpacity=false,allColours=false}={}){
 if(!Object.hasOwn(TYPES,kind))return catalog;
 return {...catalog,types:{...catalog.types,[kind]:{...catalog.types[kind],...style}},reasons:catalog.reasons.map(r=>r.kind===kind?{...r,...(allOpacity?{opacity:null}:{}),...(allColours?{color:null}:{})}:r)};
}
export function availabilityPaint(rule,person,catalog,identity=false){
 const type=catalog.types[rule.kind];
 if(!type)return {color:personColor(person),opacity:0};
 const reason=reasonFor(rule,catalog);
 const base=type.color||personColor(person);return {color:identity?personColor(person):(reason?reason.color||reasonTint(base,reason.id):base),opacity:reason?.opacity??type.opacity};
}
export function availabilityStyle(rule,person,catalog,identity=false){
 const p=availabilityPaint(rule,person,catalog,identity);
 return {"--person":p.color,"--av-fill":p.opacity+"%","--av-owner":personColor(person)};
}
export function applyReason(rule,reason){
 if(!reason)return {...rule,reasonId:""};
 if(reason.kind!==rule.kind)return rule;
 return {...rule,reasonId:reason.id,title:reason.label};
}
export function changeAvailabilityKind(rule,kind,catalog){
 if(!Object.hasOwn(TYPES,kind)||kind===rule.kind)return rule;
 const old=reasonFor(rule,catalog);
 return {...rule,kind,reasonId:"",title:old&&rule.title===old.label?"":rule.title};
}
