import {MUSCLE_EXERCISES,muscleProfile,muscleNameKey,roleWeight} from "./muscleTrainingModel.js";
export const VENUE_EQUIPMENT_KEY="ft_venue_equipment_v1";
export const EQUIPMENT_TYPES=[...new Set(MUSCLE_EXERCISES.map(e=>e.equipment))].sort();
export const venueId=location=>location&&!location.estimated&&String(location.name||"").trim()?String(location.id??location.name).trim():null;
export function readVenueEquipment(location,storage=globalThis.localStorage){const id=venueId(location);if(!id)return null;try{const row=JSON.parse(storage?.getItem(VENUE_EQUIPMENT_KEY)||"{}")[id];return row&&Array.isArray(row.types)&&Array.isArray(row.excluded)?{types:row.types.filter(t=>EQUIPMENT_TYPES.includes(t)),excluded:row.excluded.filter(x=>typeof x==="string")}:null}catch{return null}}
export function saveVenueEquipment(location,row,storage=globalThis.localStorage){const id=venueId(location);if(!id)throw Error("Confirm a workout location first.");let old;try{old=JSON.parse(storage.getItem(VENUE_EQUIPMENT_KEY)||"{}")}catch{old={}};if(!old||typeof old!=="object"||Array.isArray(old))old={};const next={types:[...new Set(row.types.filter(t=>EQUIPMENT_TYPES.includes(t)))],excluded:[...new Set(row.excluded.filter(x=>typeof x==="string"&&x.length<101))].slice(0,300)};storage.setItem(VENUE_EQUIPMENT_KEY,JSON.stringify({...old,[id]:next}));return next;}
const key=n=>muscleNameKey(muscleProfile(n)?.name||n);
export function exerciseAlternatives(name,{equipment=[],excluded=[],existing=[],limit=6}={}){
 const p=muscleProfile(name);if(!p)return [];const blocked=new Set([name,...excluded,...existing].map(key)),heads=Object.entries(p.detail).filter(([,n])=>n>=2);
 return MUSCLE_EXERCISES.filter(e=>!blocked.has(key(e.name))&&e.pattern===p.pattern&&(!equipment.length||equipment.includes(e.equipment))).map(e=>{let overlap=0,den=0;for(const [id,n] of heads){const weight=roleWeight(n);den+=weight;overlap+=Math.min(weight,roleWeight(e.detail[id]||0))}return {...e,overlap:den?overlap/den:0};}).filter(e=>e.overlap>=.45).sort((a,b)=>b.overlap-a.overlap||a.name.localeCompare(b.name)).slice(0,limit);
}
