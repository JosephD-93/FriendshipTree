import {normalizeVariant,variantKey} from "./exerciseVariants.js";
import {muscleNameKey,muscleProfile,validateMuscleEmphasis} from "./muscleTrainingModel.js";
export const EXERCISE_PRESET_KEY="ft_exercise_presets_v1",EXERCISE_PRESET_EVENT="ft-exercise-presets";
const key=name=>muscleNameKey(muscleProfile(name)?.name||name);
export function validateExercisePresets(rows){
 if(!Array.isArray(rows)||rows.length>300)throw Error("Invalid exercise presets");
 const ids=new Set(),defaults=new Set();
 for(const p of rows){
  if(!p||typeof p.id!=="string"||!p.id||p.id.length>100||ids.has(p.id)||typeof p.name!=="string"||!p.name.trim()||p.name.length>100||!muscleProfile(p.name)||typeof p.label!=="string"||!p.label.trim()||p.label.length>60||typeof p.preferred!=="boolean")throw Error("Invalid exercise preset");
  ids.add(p.id);
  if(p.variant!==undefined&&(!normalizeVariant(p.name,p.variant)||Object.keys(normalizeVariant(p.name,p.variant)).some(k=>p.variant[k]!==normalizeVariant(p.name,p.variant)[k])))throw Error("Invalid preset technique");
  if(p.emphasis!==undefined)validateMuscleEmphasis(p.emphasis);
  if(!p.variant&&!p.emphasis)throw Error("Choose technique or personal emphasis before saving");
  if(p.preferred){if(defaults.has(key(p.name)))throw Error("Only one preferred preset per exercise");defaults.add(key(p.name))}
 }
 return rows;
}
export function readExercisePresets(storage=globalThis.localStorage){const raw=storage.getItem(EXERCISE_PRESET_KEY);return validateExercisePresets(raw===null?[]:JSON.parse(raw));}
function write(rows,storage){validateExercisePresets(rows);storage.setItem(EXERCISE_PRESET_KEY,JSON.stringify(rows));if(typeof window!=="undefined")window.dispatchEvent(new Event(EXERCISE_PRESET_EVENT));return rows;}
export function presetsFor(name,rows){return rows.filter(p=>key(p.name)===key(name)).sort((a,b)=>Number(b.preferred)-Number(a.preferred)||a.label.localeCompare(b.label));}
export function preferredPreset(name,storage=globalThis.localStorage){try{return presetsFor(name,readExercisePresets(storage)).find(p=>p.preferred)||null}catch{return null}}
export function saveExercisePreset({id,name,label,variant,emphasis},storage=globalThis.localStorage){
 const rows=readExercisePresets(storage),p={id,name,label:String(label||"").trim(),preferred:false,...(variant?{variant:normalizeVariant(name,variant)||variant}:{}),...(emphasis&&Object.keys(emphasis).length?{emphasis:{...emphasis}}:{})};
 return write([...rows,p],storage);
}
export function preferExercisePreset(id,storage=globalThis.localStorage){
 const rows=readExercisePresets(storage),p=rows.find(x=>x.id===id);if(!p)throw Error("Preset no longer exists");
 return write(rows.map(x=>key(x.name)!==key(p.name)?x:{...x,preferred:x.id===id&&!p.preferred}),storage);
}
export function deleteExercisePreset(id,storage=globalThis.localStorage){return write(readExercisePresets(storage).filter(p=>p.id!==id),storage);}
export function techniqueSnapshot(p){return {...(p?.variant?{variant:{...p.variant}}:{}),...(p?.emphasis?{emphasis:{...p.emphasis}}:{})};}
