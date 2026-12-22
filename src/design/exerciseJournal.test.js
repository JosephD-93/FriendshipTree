import test from "node:test";import assert from "node:assert/strict";import {calendarExercise,makeExerciseRow,sessionExerciseRows,strengthHistory,strengthSummary,climbSummary,climbHistory,exerciseHistory,validateExerciseRows,EXERCISE_KEY} from "./exerciseJournal.js";import {GROUP_COLLECTIONS,STORAGE_KEYS,makeRecordPacket,decodeCollection} from "../services/recordExchangeCore.js";import {AUTO_KEYS} from "../services/driveAutoPayload.js";import {RESTORE_GROUPS} from "../services/selectiveRestore.js";import {readFileSync} from "node:fs";import {transformSync} from "esbuild";
const day="2026-12-20",event={id:"gym1",date:day,title:"Gym",startTime:"10:00",endTime:"11:00",plannerStatus:"completed"},w=calendarExercise(event,day),now=new Date(day+"T20:00:00"),make=(draft,id="a",workout=w,e=event)=>makeExerciseRow({w:workout,event:e,draft,id,now});
test("gym sets validate measured loads and reps and attach to either source",()=>{const r=make({name:"Bench press",loadType:"external",kg:"40",reps:"8"});assert.equal(r.kg,40);assert.equal(strengthSummary([r]).reps,8);assert.equal(sessionExerciseRows([r],{...w,id:"watch"},event).length,1);assert.throws(()=>make({name:"Bench press",loadType:"external",kg:"",reps:"8"}));assert.throws(()=>make({name:"Bench press",loadType:"external",kg:40,reps:1.5}));assert.equal(make({name:"Push up",loadType:"bodyweight",reps:10}).kg,null);assert.equal(calendarExercise({...event,private:true},day),null);});
test("history compares same exercise, load type and reps; grades stay separate",()=>{const r=make({name:"Bench press",loadType:"external",kg:40,reps:8}),prior={...r,startMs:r.startMs-86400000,day:"2026-12-19",id:"b",kg:35};assert.deepEqual(strengthHistory([prior,{...prior,id:"c",reps:10}],r),[prior]);const c=make({discipline:"boulder",system:"V",grade:"V3",outcome:"sent"}, "c",{...w,workoutType:"climb"});const rows=[c,{...c,id:"d",grade:"V5",outcome:"attempted"},{...c,id:"e",system:"Font",grade:"6A"}];assert.deepEqual(climbSummary(rows).best,[{system:"V",grade:"V3"},{system:"Font",grade:"6A"}]);assert.equal(climbHistory(rows,"V")[0].grade,"V3");assert.throws(()=>validateExerciseRows([{...c,system:"French"}]));});
test("overview deduplicates archived workouts and confirmed calendar, excludes plans and unions overlapping time",()=>{const workout={date:day+"T10:00:00",type:"strengthTraining",duration:60},overlap={date:day+"T10:30:00",type:"walking",duration:60};const r=exerciseHistory({workouts:[workout,workout,overlap],events:[event,{...event,id:"future",title:"Climbing",plannerStatus:"planned",startTime:"14:00",endTime:"15:00"}],from:day,to:day,now:+now});assert.equal(r.sessions.length,2);assert.equal(r.minutes,90);assert.equal(r.daily[0].minutes,90);assert.equal(r.days,1);});
test("exercise records are part of health sync and recovery allowlists",()=>{const r=make({name:"Row",loadType:"external",kg:30,reps:10});assert.ok(GROUP_COLLECTIONS.health.includes("exerciseJournal"));assert.equal(STORAGE_KEYS.exerciseJournal,EXERCISE_KEY);assert.ok(AUTO_KEYS.includes(EXERCISE_KEY));assert.ok(RESTORE_GROUPS.health.keys.includes(EXERCISE_KEY));const p=makeRecordPacket({seedId:"seed",collection:"exerciseJournal",parent:null,before:[],after:[r]});assert.deepEqual(decodeCollection([{id:"rev",value:p}],"seed","exerciseJournal").records,[r]);});
test("exercise pages parse as JSX",()=>{for(const name of ["ExerciseJournal.jsx","ExerciseOverview.jsx","WorkoutDetails.jsx","DailyActivityGrid.jsx","StackHealthOverview.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));});

import {defaultPulldown,changeVariant,normalizeVariant,variantKey} from "./exerciseVariants.js";
import {makeRatedGymSet,editGymSetVariant,gymSetDraft,makeGymPlanExercise} from "./gymWorkoutModel.js";
import {muscleProfile,muscleTraining,MUSCLE_GROUPS} from "./muscleTrainingModel.js";
import {muscleRecovery} from "./trainingRecoveryModel.js";
import {progressionSeries} from "./strengthProgressionModel.js";
import {nextSetReview} from "./trainingGuidanceModel.js";
import {ANATOMY_ATTACHMENTS,MUSCLE_LAYERS} from "./muscleAnatomyLayers.js";
test("pulldown technique persists per set and changes modest anatomical emphasis without mutating the base model",()=>{
 const name="Lat Pulldown",base=defaultPulldown(name),narrow=changeVariant(name,base,"attachment","vHandle");
 assert.equal(narrow.width,"narrow");assert.equal(narrow.grip,"neutral");
 const arched=changeVariant(name,changeVariant(name,narrow,"path","navel"),"posture","arched");
 const straightProfile=muscleProfile(name,base),archedProfile=muscleProfile(name,arched);
 assert.equal(straightProfile.detail.lats,5);assert.equal(archedProfile.detail.lats,5);assert.equal(archedProfile.detail.erectors,2);
 assert.ok(archedProfile.detail.deltRear>straightProfile.detail.deltRear);
 assert.equal(muscleProfile(name).detail.erectors,undefined);
 assert.equal(normalizeVariant(name,{posture:"unknown"}),null);
 const slot={id:"variant-one",loadType:"external",kg:45,reps:8};
 const a=makeRatedGymSet(w,event,{name,variant:base},slot,now);
 const b=makeRatedGymSet(w,event,{name,variant:arched},{...slot,id:"variant-two"},now);
 assert.deepEqual(a.variant,base);assert.deepEqual(b.variant,arched);
 assert.throws(()=>validateExerciseRows([{...a,variant:{posture:"bad"}}]));
 assert.equal(variantKey(name,gymSetDraft({name,variant:arched},slot).variant),variantKey(name,arched));
 const changed=editGymSetVariant([a,b],b.id,base,b);
 assert.deepEqual(changed[0],a);assert.equal(changed[1].createdAt,b.createdAt);assert.deepEqual(changed[1].variant,base);
 assert.equal(editGymSetVariant([a],a.id,null,a)[0].variant,undefined);
 const next=makeGymPlanExercise({name,loadType:"external"},[b],{...w,startMs:w.startMs+86400000},()=>"draft");
 assert.deepEqual(next.variant,arched);
 const opts={from:day,to:day,now:+now};
 assert.equal(muscleTraining([a,b],opts).heads.erectors,.5);
 const recovery=muscleRecovery([a,b],{day,now:+now});
 assert.ok(recovery.groups.find(g=>g.id==="back").all48>0);
 assert.equal(progressionSeries([a,b],{name,variant:base,reps:8,to:day,now:+now}).sets,1);
 assert.equal(progressionSeries([a,b],{name,reps:8,to:day,now:+now}).sets,0);
 assert.equal(nextSetReview([a,b],{name,day,variant:base,now:+now}).last.id,a.id);
});
test("anatomical attachments identify known muscle regions and components compile",()=>{
 const heads=new Set(MUSCLE_GROUPS.flatMap(g=>g[2].map(h=>h[0])));
 for(const [id,a] of Object.entries(ANATOMY_ATTACHMENTS)){assert.ok(heads.has(id),id);assert.ok(MUSCLE_LAYERS[a.side][a.layer].some(x=>x[0]===id),id);assert.ok(a.origin&&a.insertion&&a.fibres.length);}
 for(const name of ["MuscleTraining.jsx","GymWorkout.jsx","PulldownTechnique.jsx","StrengthProgression.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));
});
