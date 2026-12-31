// Static positions have a time measurement, not a fictional repetition count.
const key=n=>String(n||"").trim().toLowerCase().replace(/[\u2010-\u2015]/g,"-").replace(/\s+/g," ");
const names=["Plank","Side Plank","Copenhagen Plank","Wall Sit","Dead Hang","Towel Hang","Hollow Hold","Hollow Body Hold","L-sit","Tuck L-sit","V-sit","Front Lever","Tuck Front Lever","Advanced Tuck Front Lever","Straddle Front Lever","Back Lever","Tuck Back Lever","Planche","Tuck Planche","Advanced Tuck Planche","Straddle Planche","Handstand","Wall Handstand","Frog Stand","Flexed-arm Hang","Support Hold","Ring Support Hold","Glute Bridge Hold","Arch Hold","Reverse Plank"];
export const TIMED_HOLD_NAMES=Object.freeze(names);
const known=new Set(names.map(key));export const isTimedHold=name=>known.has(key(name))||known.has(key(name).replace(/ hold$/,""))||known.has(key(name).replace(/^(l|v) sit$/,"$1-sit"));
export const validHoldSeconds=n=>Number.isInteger(n)&&n>=1&&n<=3600;
export const elapsedHoldSeconds=(start,now)=>Number.isFinite(start)&&start>0&&Number.isFinite(now)&&now>=start?Math.floor((now-start)/1000):0;
const setupKey=v=>JSON.stringify(Object.entries(v||{}).sort(([a],[b])=>a.localeCompare(b)));
export function holdHistory(rows,name,loadType="bodyweight",kg=null,variant){const days=new Map();for(const r of rows){if(r.type!=="strength"||key(r.name)!==key(name)||r.loadType!==loadType||loadType!=="bodyweight"&&(!Number.isFinite(kg)||r.kg!==kg)||setupKey(r.variant)!==setupKey(variant)||!validHoldSeconds(r.holdSeconds)||r.setType==="warmup"||r.setType==="technique")continue;days.set(r.day,Math.max(days.get(r.day)||0,r.holdSeconds))}return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([day,seconds])=>({day,seconds}));}

export const GYM_MEASUREMENT_KEY="ft_gym_measurement_preferences_v1";
const validMode=m=>m==="reps"||m==="time";
export function savedMeasurement(name,storage=globalThis.localStorage){try{const m=JSON.parse(storage?.getItem(GYM_MEASUREMENT_KEY)||"{}")[key(name)];return validMode(m)?m:null}catch{return null}}
export function rememberMeasurement(name,mode,storage=globalThis.localStorage){if(!validMode(mode)||!key(name))throw Error("Invalid exercise measurement");if(!storage)return;let old;try{old=JSON.parse(storage.getItem(GYM_MEASUREMENT_KEY)||"{}")}catch{old={}};if(!old||typeof old!=="object"||Array.isArray(old))old={};storage.setItem(GYM_MEASUREMENT_KEY,JSON.stringify({...old,[key(name)]:mode}));}
export function exerciseMeasurement(exercise){return validMode(exercise?.measurement)?exercise.measurement:isTimedHold(exercise?.name)?"time":"reps";}
export function preferredMeasurement(name,storage=globalThis.localStorage){return savedMeasurement(name,storage)||(isTimedHold(name)?"time":"reps");}
export function recordMeasurement(r){return Object.hasOwn(r,"holdSeconds")?"time":"reps";}
export function changeExerciseMeasurement(exercise,mode,completedIds=[]){if(!validMode(mode))throw Error("Invalid exercise measurement");if(exerciseMeasurement(exercise)===mode)return exercise;const complete=new Set(completedIds);if(exercise.sets.some(s=>!complete.has(s.id)&&s.holdStartedAt))throw Error("Stop the running timer before changing measurement.");return {...exercise,measurement:mode,sets:exercise.sets.map(s=>complete.has(s.id)?s:{...s,...(mode==="time"?{holdSeconds:s.holdSeconds??""}:{reps:s.reps??""}),holdStartedAt:0})};}
