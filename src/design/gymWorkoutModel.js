import {exerciseMeasurement,preferredMeasurement,recordMeasurement,validHoldSeconds} from "./calisthenicsModel.js";
import {preferredPreset,techniqueSnapshot} from "./personalExercisePresets.js";
import {normalizeVariant,variantKey} from "./exerciseVariants.js";
import {replaceSetEffort,effortFields} from "./setEffortModel.js";
import {MUSCLE_EXERCISES} from "./muscleTrainingModel.js";
import {makeExerciseRow,sessionExerciseRows,validateExerciseRows} from "./exerciseJournal.js";
export const gymNameKey=n=>String(n||"").trim().toLowerCase().replace(/\s+/g," ");
const library=[
["Bench Press (Barbell)","Chest","Barbell","bench"],["Bench Press (Dumbbell)","Chest","Dumbbell","bench"],["Incline Bench Press (Dumbbell)","Chest","Dumbbell","incline"],["Chest Press (Machine)","Chest","Machine","seated"],["Cable Fly","Chest","Cable","fly"],["Push-up","Chest","Bodyweight","pushup"],["Chest Dip","Chest","Bodyweight","dip"],
["Lat Pulldown","Back","Cable","pulldown"],["Pull-up","Back","Bodyweight","pullup"],["Chin-up","Back","Bodyweight","pullup"],["Assisted Pull-up","Back","Assisted","pullup"],["Seated Cable Row","Back","Cable","row"],["Bent-over Row (Barbell)","Back","Barbell","bentrow"],["One-arm Dumbbell Row","Back","Dumbbell","bentrow"],["Deadlift (Barbell)","Back","Barbell","hinge"],["Back Extension","Back","Bodyweight","hinge"],
["Shoulder Press (Dumbbell)","Shoulders","Dumbbell","overhead"],["Overhead Press (Barbell)","Shoulders","Barbell","overhead"],["Shoulder Press (Machine)","Shoulders","Machine","overhead"],["Lateral Raise","Shoulders","Dumbbell","fly"],["Front Raise","Shoulders","Dumbbell","fly"],["Reverse Fly","Shoulders","Dumbbell","bentrow"],["Face Pull","Shoulders","Cable","row"],
["Biceps Curl (Dumbbell)","Arms","Dumbbell","curl"],["Biceps Curl (Barbell)","Arms","Barbell","curl"],["Hammer Curl","Arms","Dumbbell","curl"],["Triceps Pushdown","Arms","Cable","curl"],["Overhead Triceps Extension","Arms","Dumbbell","overhead"],["Bench Dip","Arms","Bodyweight","dip"],
["Squat (Barbell)","Legs","Barbell","squat"],["Goblet Squat","Legs","Dumbbell","squat"],["Leg Press","Legs","Machine","legpress"],["Leg Extension","Legs","Machine","legpress"],["Leg Curl","Legs","Machine","legpress"],["Romanian Deadlift","Legs","Barbell","hinge"],["Lunge (Dumbbell)","Legs","Dumbbell","lunge"],["Bulgarian Split Squat","Legs","Dumbbell","lunge"],["Standing Calf Raise","Legs","Machine","standing"],["Hip Thrust","Glutes","Barbell","bridge"],["Glute Bridge","Glutes","Bodyweight","bridge"],["Hip Abduction","Glutes","Machine","seated"],
["Crunch","Core","Bodyweight","crunch"],["Hanging Leg Raise","Core","Bodyweight","pullup"],["Sit-up","Core","Bodyweight","crunch"],["Russian Twist","Core","Bodyweight","crunch"],["Cable Crunch","Core","Cable","crunch"],["Kettlebell Swing","Full body","Kettlebell","hinge"],["Thruster","Full body","Barbell","squat"],["Ball Slam","Full body","Other","overhead"]
];
const LEGACY_GYM_LIBRARY=library.map(([name,muscle,equipment,pose])=>({name,muscle,equipment,pose,loadType:equipment==="Bodyweight"?"bodyweight":equipment==="Assisted"?"assisted":"external"}));
export const GYM_LIBRARY=[...new Map([...MUSCLE_EXERCISES,...LEGACY_GYM_LIBRARY].map(e=>[gymNameKey(e.name),e])).values()];
export function gymLibrary(rows){const found=new Map(GYM_LIBRARY.map(e=>[gymNameKey(e.name),e]));for(const r of rows.filter(r=>r.type==="strength").slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))){const k=gymNameKey(r.name);if(!found.has(k))found.set(k,{name:r.name,muscle:"Personal",equipment:r.loadType==="bodyweight"?"Bodyweight":r.loadType==="assisted"?"Assisted":"Other",loadType:r.loadType,pose:"custom"});}return [...found.values()].sort((a,b)=>a.name.localeCompare(b.name));}
export function lastGymSets(rows,name,before,variant,matchTechnique=false){const matching=rows.filter(r=>r.type==="strength"&&gymNameKey(r.name)===gymNameKey(name)&&r.startMs<before&&(!matchTechnique||variantKey(name,r.variant)===variantKey(name,variant)));if(!matching.length)return [];const latest=Math.max(...matching.map(r=>r.startMs));return matching.filter(r=>r.startMs===latest).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));}
const form=r=>({loadType:r.loadType,kg:r.kg==null?"":String(r.kg),reps:String(r.reps??""),repMin:r.repMin??"",repMax:r.repMax??"",...(Object.hasOwn(r,"holdSeconds")?{holdSeconds:String(r.holdSeconds??"")}:{})});
const holdSetup=setup=>{const next={...setup};if(next.variant?.tempo!==undefined){next.variant={...next.variant};delete next.variant.tempo;if(!Object.keys(next.variant).length)delete next.variant;}return next;};
export function makeGymPlanExercise(exercise,rows,w,id=()=>crypto.randomUUID()){const measurement=exercise.measurement||preferredMeasurement(exercise.name);if(measurement==="time"){const previous=lastGymSets(rows.filter(r=>validHoldSeconds(r.holdSeconds)),exercise.name,w.startMs),setup=holdSetup(techniqueSnapshot(preferredPreset(exercise.name)||previous.at(-1)));return {name:exercise.name,measurement,restSeconds:120,...setup,sets:(previous.length?previous:[{loadType:exercise.loadType||"bodyweight",kg:null}]).map(r=>({id:id(),loadType:r.loadType,kg:r.kg==null?"":String(r.kg),holdSeconds:"",previous:validHoldSeconds(r.holdSeconds)?{holdSeconds:r.holdSeconds,loadType:r.loadType,kg:r.kg}:null}))};}const repRows=rows.filter(r=>recordMeasurement(r)==="reps");const last=lastGymSets(repRows,exercise.name,w.startMs),preset=preferredPreset(exercise.name),setup=techniqueSnapshot(preset||last.at(-1)),previous=lastGymSets(repRows,exercise.name,w.startMs,setup.variant,true);return {name:exercise.name,measurement,restSeconds:120,...setup,sets:(previous.length?previous:[{loadType:exercise.loadType||"external",kg:null,reps:""}]).map((r,i)=>({id:id(),...form(r),previous:previous[i]?{kg:r.kg,reps:r.reps,loadType:r.loadType}:null}))};}
export function mergePlanExercises(plan,chosen,rows,w,id){const keys=new Set(plan.map(e=>gymNameKey(e.name)));return [...plan,...chosen.filter(e=>{const k=gymNameKey(e.name);if(!k||keys.has(k))return false;keys.add(k);return true}).map(e=>makeGymPlanExercise(e,rows,w,id))];}
// Explicit set IDs take priority. Other records (native notification, legacy journal)
// occupy the first available slot, in chronological order. Neither is written here.
export function reconcileGymSets(exercise,current){const actual=current.filter(r=>r.type==="strength"&&gymNameKey(r.name)===gymNameKey(exercise.name)).slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt));const assigned=new Map(),ids=new Set(exercise.sets.map(s=>s.id));for(const r of actual)if(ids.has(r.id))assigned.set(r.id,r);const extra=[];for(const r of actual){if(ids.has(r.id))continue;const slot=exercise.sets.find(s=>!assigned.has(s.id));if(slot)assigned.set(slot.id,r);else extra.push(r);}return [...exercise.sets.map(s=>({...s,actual:assigned.get(s.id)||null})),...extra.map(r=>({id:r.id,...form(r),previous:null,actual:r}))];}
export function nextGymSet(exercise,current){return reconcileGymSets(exercise,current).find(s=>!s.actual)||null;}
export function gymSetDraft(exercise,set){return exerciseMeasurement(exercise)==="time"?{name:exercise.name,loadType:set.loadType,kg:set.kg,holdSeconds:set.holdSeconds??"",notes:"",...holdSetup(techniqueSnapshot(exercise))}:{name:exercise.name,loadType:set.loadType,kg:set.kg,reps:set.reps,repMin:set.repMin,repMax:set.repMax,notes:"",...techniqueSnapshot(exercise)};}
export function makeCompletedGymSet(w,event,exercise,set,now=new Date()){return makeExerciseRow({w,event,draft:{...gymSetDraft(exercise,set),...effortFields(set)},id:set.id,now});}
export function gymPlanKey(w){return "ft_gym_draft_v1:"+w.id;}
export function readGymPlan(w,storage=globalThis.localStorage){try{const x=JSON.parse(storage.getItem(gymPlanKey(w))||"null");if(!x||!Array.isArray(x.exercises)||x.exercises.length>100||!x.exercises.every(e=>typeof e.name==="string"&&Array.isArray(e.sets)&&e.sets.length<=200&&e.sets.every(s=>typeof s.id==="string")))return {exercises:[],startedAt:0,finishedAt:0};return x;}catch{return {exercises:[],startedAt:0,finishedAt:0};}}
export function addGymSet(exercise,actual,id=()=>crypto.randomUUID()){const last=exercise.sets.at(-1)||actual.at(-1)||{loadType:"external",kg:"",reps:""};return {...exercise,sets:[...exercise.sets,{id:id(),...form(last),...(exerciseMeasurement(exercise)==="time"?{holdSeconds:"",reps:"",repMin:"",repMax:""}:{holdSeconds:"",reps:last.reps??""}),previous:null}]};}

export const ACTIVE_GYM_KEY="ft_active_gym_session_v1",ACTIVE_GYM_EVENT="ft-active-gym-session";
export function saveGymSession(w,event,plan,storage=globalThis.localStorage){
 // Keep the original draft key and identity. Store only enough context to reopen.
 storage.setItem(gymPlanKey(w),JSON.stringify(plan));
 const old=readActiveGym(storage);
 if(plan.startedAt&&!plan.finishedAt&&(!old||old.workout.id===w.id)){
  const workout={id:w.id,workoutType:"strength",title:w.title||"Gym",startMs:w.startMs,endMs:w.endMs,start:w.start,end:w.end,calendarOnly:!!w.calendarOnly,recorded:!!w.recorded,approximateEnd:!!w.approximateEnd,calories:w.calories??null};
  const publicEvent=event?.id!=null?{id:event.id,date:event.date,title:event.title,startTime:event.startTime,endTime:event.endTime,plannerStatus:event.plannerStatus}:null;
  storage.setItem(ACTIVE_GYM_KEY,JSON.stringify({workout,event:publicEvent}));
 }else if(old?.workout.id===w.id)storage.removeItem(ACTIVE_GYM_KEY);
 if(typeof window!=="undefined")window.dispatchEvent(new Event(ACTIVE_GYM_EVENT));
}
export function readActiveGym(storage=globalThis.localStorage){
 try{const v=JSON.parse(storage.getItem(ACTIVE_GYM_KEY)||"null"),w=v?.workout;
 return w?.workoutType==="strength"&&typeof w.id==="string"&&Number.isFinite(w.startMs)&&Number.isFinite(w.endMs)&&w.endMs>w.startMs?v:null;}catch{return null}
}
export function activeGymTimer(plan,rows,now=Date.now()){
 const last=rows.slice().sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).at(-1);
 const start=last?Date.parse(last.createdAt):plan.startedAt;
 const elapsed=Number.isFinite(start)?Math.max(0,Math.floor((now-start)/1000)):0;
 const exercise=last&&plan.exercises.find(e=>gymNameKey(e.name)===gymNameKey(last.name));
 const target=exercise?.restSeconds??120;
 const remaining=last&&plan.skippedRestId!==last.id?Math.max(0,target-elapsed):0;
 const restPhase=!last||target===0?"neutral":elapsed<target-15?"neutral":elapsed<=target+15?"near":"over";
 return {last,elapsed,remaining,target,restPhase,label:remaining>0?"Rest":last?"Since last set":"Workout"};
}
export function editCompletedGymField(rows,id,field,value,expected){
 if(!["kg","reps","holdSeconds"].includes(field))throw Error("Unsupported set field");
 const prior=rows.find(r=>r.id===id&&r.type==="strength");
 if(!prior)throw Error("Recorded set no longer exists");
 if(prior[field]!==expected)throw Error("Set changed; reopen it before editing");
 if(field!=="kg"&&field!==(recordMeasurement(prior)==="time"?"holdSeconds":"reps"))throw Error("Cannot change the unit of a recorded set");
 if(field==="kg"&&prior.loadType==="bodyweight")throw Error("Bodyweight has no external load");
 if(String(value).trim()==="")throw Error("Enter a valid "+(field==="kg"?"weight":"rep count"));
 return validateExerciseRows(rows.map(r=>r.id===id?{...r,[field]:Number(value)}:r));
}

export function editGymSetEffort(rows,id,field,value,expected){
 const prior=rows.find(r=>r.id===id&&r.type==="strength");
 if(!prior)throw Error("Recorded set no longer exists");
 if(JSON.stringify(effortFields(prior))!==JSON.stringify(effortFields(expected)))throw Error("Set effort changed; reopen it before editing");
 return validateExerciseRows(rows.map(r=>r.id===id?replaceSetEffort(r,field,value):r));
}

// Completion and its first effort rating are one validated journal write.
export function makeRatedGymSet(w,event,exercise,set,now=new Date()){return makeCompletedGymSet(w,event,exercise,{...set,effort:"easy",rir:undefined,rpe:undefined},now);}

export function editGymSetVariant(rows,id,value,expected){const prior=rows.find(r=>r.id===id&&r.type==="strength");if(!prior)throw Error("Recorded set no longer exists");if(variantKey(prior.name,prior.variant)!==variantKey(prior.name,expected?.variant))throw Error("Set technique changed; reopen it");const next={...prior};if(value===null)delete next.variant;else {const v=normalizeVariant(prior.name,value);if(!v)throw Error("Invalid technique");next.variant=v;}if(variantKey(prior.name,next.variant)!==variantKey(prior.name,prior.variant))delete next.emphasis;return validateExerciseRows(rows.map(r=>r.id===id?next:r));}

export function editGymSetEmphasis(rows,id,value,expected){const prior=rows.find(r=>r.id===id&&r.type==="strength");if(!prior)throw Error("Recorded set no longer exists");if(JSON.stringify(prior.emphasis||{})!==JSON.stringify(expected?.emphasis||{})||variantKey(prior.name,prior.variant)!==variantKey(prior.name,expected?.variant))throw Error("Set emphasis changed; reopen it");const next={...prior};if(value&&Object.keys(value).length)next.emphasis={...value};else delete next.emphasis;return validateExerciseRows(rows.map(r=>r.id===id?next:r));}

// Apply a technique correction only to the selected exercise in this session.
export function applyGymTechniqueScope(rows,w,event,name,setup,scope){
 if(!["future","all"].includes(scope))throw Error("Choose which sets to update");
 if(scope==="future")return rows;
 const selected=sessionExerciseRows(rows,w,event).filter(r=>gymNameKey(r.name)===gymNameKey(name));
 let next=rows;
 for(const r of selected){
  next=editGymSetVariant(next,r.id,(recordMeasurement(r)==="time"?holdSetup(setup).variant:setup.variant)??null,r);
  if(Object.hasOwn(setup,"emphasis")){
   const updated=next.find(x=>x.id===r.id);
   next=editGymSetEmphasis(next,r.id,setup.emphasis,updated);
  }
 }
 return next;
}
// A discard can only remove sets created after an explicitly captured session baseline.
// Existing records, other workouts, and older sessions with unknown provenance are protected.
export function discardGymSessionRows(rows,w,event,plan){
 const matches=sessionExerciseRows(rows,w,event);
 if(matches.length&&(!Array.isArray(plan.discardBaseline)||!Number.isFinite(plan.startedAt)||plan.startedAt<=0))throw Error("This session has no safe discard baseline. Save it or remove its sets individually.");
 const protectedIds=new Set(plan.discardBaseline||[]);
 const remove=new Set(matches.filter(r=>!protectedIds.has(r.id)&&Date.parse(r.createdAt)>=plan.startedAt).map(r=>r.id));
 return rows.filter(r=>!remove.has(r.id));
}

// An empty editor is not an instruction to erase a planned or completed value.
export function gymCellReplacement(field,raw){const text=String(raw??"").trim();if(!text||!["kg","reps","holdSeconds"].includes(field))return null;const n=Number(text);return Number.isFinite(n)&&(field==="kg"?n>=0&&n<=1000:Number.isInteger(n)&&n>=1&&n<=(field==="holdSeconds"?3600:500))?text:null;}
