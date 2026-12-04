import {personColor,TYPES} from "./availabilityModel.js";
const hex=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:null;
const opacity=(v,fallback)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):fallback;
const defaults={busy:{color:"#34383d",opacity:75},free:{color:null,opacity:30},join:{color:"#45bfa6",opacity:49}};
export const STARTER_REASONS=[
 {id:"work",kind:"busy",label:"Work",color:"#64748b",opacity:75},
 {id:"appointment",kind:"busy",label:"Appointment",color:"#d97706",opacity:55},
 {id:"family",kind:"busy",label:"Family commitment",color:"#b45379",opacity:55},
 {id:"travel",kind:"busy",label:"Travel",color:"#6b7280",opacity:60},
 {id:"climbing",kind:"join",label:"Climbing",color:"#0d9488",opacity:60},
 {id:"gym",kind:"join",label:"Gym",color:"#2563eb",opacity:55},
 {id:"walk",kind:"join",label:"Walk",color:"#65a30d",opacity:55}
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
export function availabilityPaint(rule,person,catalog,identity=false){
 const type=catalog.types[rule.kind];
 if(!type)return {color:personColor(person),opacity:0};
 const reason=reasonFor(rule,catalog);
 return {color:identity?personColor(person):(reason?.color||type.color||personColor(person)),opacity:reason?.opacity??type.opacity};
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
