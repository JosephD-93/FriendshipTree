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

import {MOVEMENT_VARIANT_NAMES} from "./movementVariants.js";
import {supportsVariant,defaultVariant,variantFields} from "./exerciseVariants.js";
test("movement technique schemas cover catalogue names and keep old records unchanged",()=>{
 assert.ok(MOVEMENT_VARIANT_NAMES.length>=100);
 for(const name of MOVEMENT_VARIANT_NAMES){
  assert.ok(muscleProfile(name),name);
  assert.equal(supportsVariant(name),true,name);
  const v=defaultVariant(name);assert.deepEqual(normalizeVariant(name,v),v,name);
  const base=muscleProfile(name),before=JSON.stringify(base);
  const p=muscleProfile(name,v);assert.equal(JSON.stringify(base),before);
  for(const [id,,opts] of variantFields(name))for(const [value] of opts){
   const next=changeVariant(name,v,id,value);assert.ok(normalizeVariant(name,next),name+" "+id);
   const profile=muscleProfile(name,next);for(const n of Object.values(profile.detail))assert.ok(Number.isInteger(n)&&n>=1&&n<=5,name);
  }
 }
 assert.equal(supportsVariant("My custom row"),false);
 const row="Seated Cable Row",standard=defaultVariant(row),high=changeVariant(row,standard,"path","chest");
 assert.ok(muscleProfile(row,high).detail.deltRear>muscleProfile(row,standard).detail.deltRear);
 const press="Bench Press (Barbell)",flat=defaultVariant(press),incline=changeVariant(press,flat,"angle","incline");
 assert.ok(muscleProfile(press,incline).detail.deltFront>muscleProfile(press,flat).detail.deltFront);
 const calf="Standing Calf Raise",straight=defaultVariant(calf),bent=changeVariant(calf,straight,"knees","bent");
 assert.ok(muscleProfile(calf,bent).detail.gastMed<muscleProfile(calf,straight).detail.gastMed);
 const slot={id:"family-a",loadType:"external",kg:45,reps:8};
 const a=makeRatedGymSet(w,event,{name:press,variant:flat},slot,now),b=makeRatedGymSet(w,event,{name:press,variant:incline},{...slot,id:"family-b"},now);
 assert.deepEqual(a.variant,flat);assert.deepEqual(b.variant,incline);
 assert.equal(progressionSeries([a,b],{name:press,variant:flat,reps:8,to:day,now:+now}).sets,1);
 assert.equal(progressionSeries([a,b],{name:press,reps:8,to:day,now:+now}).sets,0);
 assert.deepEqual(editGymSetVariant([a,b],b.id,flat,b)[0],a);
 assert.throws(()=>validateExerciseRows([{...a,variant:{angle:"invalid"}}]));
});

import {matchesGoalLift} from "./strengthGoalModel.js";
test("known technique changes do not falsely satisfy a different strength goal",()=>{
 const name="Deadlift (Barbell)",variant=defaultVariant(name);
 assert.equal(matchesGoalLift({name,variant},"deadlift"),true);
 assert.equal(matchesGoalLift({name,variant:changeVariant(name,variant,"style","sumo")},"deadlift"),false);
 const bench="Bench Press (Barbell)",flat=defaultVariant(bench);
 assert.equal(matchesGoalLift({name:bench,variant:changeVariant(bench,flat,"angle","incline")},"bench"),false);
 assert.equal(matchesGoalLift({name:bench},"bench"),true);
});

import {saveExercisePreset,readExercisePresets,preferExercisePreset,deleteExercisePreset,preferredPreset,techniqueSnapshot} from "./personalExercisePresets.js";
import {editGymSetEmphasis} from "./gymWorkoutModel.js";
test("named personal setups preserve completed set snapshots and one explicit default",()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
 const name="Lat Pulldown",variant=defaultPulldown(name),narrow=changeVariant(name,variant,"attachment","vHandle"),emphasis={lats:4,teresMajor:4};
 saveExercisePreset({id:"wide",name,label:"My straight bar",variant},storage);
 saveExercisePreset({id:"narrow",name,label:"Narrow neutral",variant:narrow,emphasis},storage);
 preferExercisePreset("wide",storage);preferExercisePreset("narrow",storage);
 assert.equal(preferredPreset(name,storage).id,"narrow");assert.equal(readExercisePresets(storage).filter(p=>p.preferred).length,1);
 const setup=techniqueSnapshot(preferredPreset(name,storage));
 const row=makeRatedGymSet(w,event,{name,...setup},{id:"personal",loadType:"external",kg:40,reps:8},now);
 assert.deepEqual(row.emphasis,emphasis);assert.deepEqual(row.variant,narrow);
 assert.equal(muscleProfile(name,narrow,row.emphasis).detail.lats,4);
 assert.equal(muscleProfile(name,narrow).detail.lats,5);
 assert.equal(muscleTraining([row],{from:day,to:day,now:+now}).personalized,1);
 assert.throws(()=>validateExerciseRows([{...row,emphasis:{fakeMuscle:4}}]));
 assert.throws(()=>validateExerciseRows([{...row,emphasis:{lats:6}}]));
 const corrected=editGymSetEmphasis([row],row.id,{lats:3},row);
 assert.equal(corrected[0].emphasis.lats,3);assert.equal(row.emphasis.lats,4);assert.equal(corrected[0].createdAt,row.createdAt);
 assert.equal(editGymSetEmphasis([row],row.id,null,row)[0].emphasis,undefined);
 assert.equal(editGymSetVariant([row],row.id,variant,row)[0].emphasis,undefined);
 deleteExercisePreset("narrow",storage);
 assert.equal(preferredPreset(name,storage),null);assert.deepEqual(row.emphasis,emphasis);
 assert.deepEqual(row.variant,narrow);
 const lower={...row,emphasis:{lats:1,teresMajor:1}};
 const recovery=muscleRecovery([lower],{day,now:+now});assert.equal(recovery.groups.find(g=>g.id==="back").all48,1);
 assert.doesNotThrow(()=>transformSync(readFileSync(new URL("PersonalExerciseSettings.jsx",import.meta.url),"utf8"),{loader:"jsx"}));
});

import {ANATOMY_FIBRES,ANATOMY_TENDONS} from "./muscleAnatomyLayers.js";
test("detailed muscle drawings use known fibres and shape-following selection; exercise details can collapse",()=>{
 const heads=new Set(MUSCLE_GROUPS.flatMap(g=>g[2].map(h=>h[0])));
 assert.ok(Object.keys(ANATOMY_FIBRES).length>=25);
 for(const [id,paths] of Object.entries(ANATOMY_FIBRES)){assert.ok(heads.has(id),id);assert.ok(paths.length>0&&paths.every(d=>d.startsWith("M")),id);}
 assert.ok(ANATOMY_TENDONS.front.length&&ANATOMY_TENDONS.back.length);
 const fly=muscleProfile("Cable Fly");
 assert.deepEqual(MUSCLE_GROUPS.filter(([id])=>fly.roles[id]>0).map(g=>g[0]),["chest","shoulders"]);
 const jsx=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("MuscleTraining.css",import.meta.url),"utf8"),gym=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),technique=readFileSync(new URL("PulldownTechnique.jsx",import.meta.url),"utf8");
 assert.ok(jsx.includes('score(id)>0||id===selected'));
 assert.ok(jsx.includes('headScore(id)||0)>0'));
 assert.ok(jsx.includes('clipPath=')&&jsx.includes('className="ft-muscle-selection" d={d}'));
 assert.ok(css.includes('outline:none!important;-webkit-tap-highlight-color:transparent'));
 assert.ok(jsx.includes('Muscle involvement*')&&!jsx.includes('Estimated involvement'));
 assert.ok(gym.includes('onCollapse={()=>{setFigureOpen(null);setMuscleOpen(null)}}'));
 assert.ok(technique.includes('details.current.open=false'));
 for(const source of [jsx,gym,technique])assert.doesNotThrow(()=>transformSync(source,{loader:"jsx"}));
});

import {ANATOMY_VIEWS,anatomyViewForGroup} from "./muscleAnatomyLayers.js";
test("expanded anatomical attachment coverage and regional zooms retain exact diagram paths",()=>{
 assert.ok(Object.keys(ANATOMY_ATTACHMENTS).length>=40);
 for(const [id,a] of Object.entries(ANATOMY_ATTACHMENTS)){
  assert.ok(MUSCLE_LAYERS[a.side][a.layer].some(x=>x[0]===id),id);
  assert.ok(a.o.length&&a.i.length&&a.fibres.length,id);
  for(const [x,y] of [...a.o,...a.i])assert.ok(x>=0&&x<=75&&y>=0&&y<=326,id);
 }
 for(const [id] of MUSCLE_GROUPS)assert.ok(ANATOMY_VIEWS[anatomyViewForGroup(id)]);
 for(const {viewBox} of Object.values(ANATOMY_VIEWS)){const [x,y,w,h]=viewBox.split(" ").map(Number);assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=150&&y+h<=326);}
 assert.equal(anatomyViewForGroup("chest"),"torso");assert.equal(anatomyViewForGroup("calves"),"calves");
 const source=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8");
 assert.ok(source.includes("viewBox={ANATOMY_VIEWS[view]?.viewBox||ANATOMY_VIEWS.full.viewBox}"));
 assert.ok(source.includes('aria-label="Restore full body"'));
 assert.doesNotThrow(()=>transformSync(source,{loader:"jsx"}));
});

import {anatomyLocation} from "./muscleAnatomyLayers.js";
test("all mapped muscle heads have attachment descriptions and a valid location for list inspection",()=>{
 for(const [, ,heads] of MUSCLE_GROUPS)for(const [id] of heads){
  const a=ANATOMY_ATTACHMENTS[id],loc=anatomyLocation(id);
  assert.ok(a&&loc,id);
  assert.ok(a.origin&&a.insertion&&a.fibres.length,id);
  assert.ok(MUSCLE_LAYERS[loc.side][loc.layer].some(([h])=>h===id),id);
 }
 assert.equal(anatomyLocation("unknown"),null);
 assert.deepEqual(anatomyLocation("pecStern"),{side:"front",layer:"outer"});
 assert.deepEqual(anatomyLocation("teresMajor"),{side:"back",layer:"deep"});
 const jsx=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8");
 assert.ok(jsx.includes('onInspect(group[0],id,true)'));
 assert.ok(jsx.includes('setLayer(loc.layer);setView(anatomyViewForGroup'));
 assert.ok(jsx.includes('aria-pressed={inspect?.id===id}'));
 assert.doesNotThrow(()=>transformSync(jsx,{loader:"jsx"}));
});

import {LATERAL_LAYERS,LATERAL_VIEWS,lateralLocation} from "./lateralAnatomy.js";
test("lateral anatomy uses unique valid muscle IDs, projected markers and bounded regional views",()=>{
 const known=new Set(MUSCLE_GROUPS.flatMap(g=>g[2].map(h=>h[0])));
 for(const [depth,shapes] of Object.entries(LATERAL_LAYERS)){
  const ids=new Set();
  for(const m of shapes){assert.ok(known.has(m.id)&&!ids.has(m.id),m.id);ids.add(m.id);assert.equal(lateralLocation(m.id),depth);assert.ok(m.d.startsWith("M")&&m.fibres.length&&m.o.length&&m.i.length);for(const [x,y] of [...m.o,...m.i])assert.ok(x>=0&&x<=150&&y>=0&&y<=326);}
 }
 assert.equal(lateralLocation("gluteMed"),"outer");assert.equal(lateralLocation("iliopsoas"),"deep");assert.equal(lateralLocation("unknown"),null);
 for(const [x,y,w,h] of Object.values(LATERAL_VIEWS).map(v=>v.split(" ").map(Number)))assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=150&&y+h<=326);
 const jsx=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8");
 assert.ok(jsx.includes('orientation==="side"')&&jsx.includes('className="ft-muscle-selection" d={focus.d}'));
 assert.ok(jsx.includes('aria-label="Reverse side view"'));
 assert.doesNotThrow(()=>transformSync(jsx,{loader:"jsx"}));
});

test("detailed anatomy preserves white outlines independently of translucent inactive fills",()=>{const jsx=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8"),underlay=readFileSync(new URL("SkeletalUnderlay.jsx",import.meta.url),"utf8");assert.ok(underlay.includes("INACTIVE_MUSCLE_OPACITY=.20")&&underlay.includes("INACTIVE_OUTLINE_OPACITY=.90"));assert.ok(jsx.includes("SkeletonUnderlay side={side}")&&jsx.includes('SkeletonUnderlay side="side"'));assert.ok(jsx.includes("muscleMaterial(headBand(id)")&&jsx.includes("muscleMaterial(headBand(m.id)"));for(const code of [jsx,underlay])assert.doesNotThrow(()=>transformSync(code,{loader:"jsx"}));});

import {validateAnatomyPack,meshNormals,PACK_ATTRIBUTION,decodeAnatomyPack} from "./bodyparts3dPack.js";
test("optional anatomy pack validates bounded indexed mesh geometry without loading real assets in CI",async()=>{
 const roles=["pecClav","pecStern","deltFront","deltSide","deltRear","pecMinor","serratus","trapLower","trapMiddle","trapUpper","rhomboids","bone"],v=[0,0,0,1,0,0,0,1,0],i=[0,1,2];
 const p={schema:1,source:"BodyParts3D 4.0",region:"chest-shoulders",attribution:PACK_ATTRIBUTION,meshes:roles.map((role,k)=>({id:"FJ"+k,fma:"FMA"+k,name:role,role,v,i}))};
 assert.equal(validateAnatomyPack(p),p);assert.deepEqual([...meshNormals(v,i)],[0,0,1,0,0,1,0,0,1]);
 assert.throws(()=>validateAnatomyPack({...p,meshes:p.meshes.slice(1)}));assert.throws(()=>validateAnatomyPack({...p,meshes:[...p.meshes,p.meshes[0]]}));assert.throws(()=>validateAnatomyPack({...p,meshes:[{...p.meshes[0],i:[0,1,3]},...p.meshes.slice(1)]}));
 const compressed=await new Response(new Blob([JSON.stringify(p)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
 assert.deepEqual(await decodeAnatomyPack(compressed),p);
 await assert.rejects(()=>decodeAnatomyPack(new Blob(["invalid"])));
 for(const name of ["MuscleTraining.jsx","BodyParts3DView.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));
});

import {validateRenderedPack,decodeRenderedPack,RENDERED_VIEWS,RENDERED_ROLES,preferredRenderedView,renderedLayers} from "./bodyparts2dPack.js";
test("pre-rendered anatomy pack validates fixed image dimensions, view roles and layer selection",async()=>{
 const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAQ0KPbQAAAAASUVORK5CYII=";
 const layers=RENDERED_ROLES.map(role=>({role,x:0,y:0,w:1,h:1,image:png,edge:png}));
 const p={schema:1,source:"BodyParts3D 4.0",region:"chest-shoulders",attribution:PACK_ATTRIBUTION,width:640,height:640,views:RENDERED_VIEWS.map(([id])=>({id,layers}))};
 assert.equal(validateRenderedPack(p),p);
 assert.throws(()=>validateRenderedPack({...p,views:p.views.slice(1)}));
 assert.throws(()=>validateRenderedPack({...p,views:[{id:"front",layers:[{...layers[0],w:2},...layers.slice(1)]},...p.views.slice(1)]}));
 assert.equal(preferredRenderedView(id=>id==="pecStern"?5:0),"front");
 assert.equal(preferredRenderedView(id=>id==="trapMiddle"?5:0),"back");
 assert.deepEqual(renderedLayers(p.views[0],{bones:false,isolate:"pecStern"}).map(x=>x.role),["pecStern"]);
 assert.ok(renderedLayers(p.views[0],{depth:"deep"}).some(x=>x.role==="pecMinor"));
 assert.ok(!renderedLayers(p.views[0],{depth:"outer"}).some(x=>x.role==="pecMinor"));
 const blob=await new Response(new Blob([JSON.stringify(p)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();assert.deepEqual(await decodeRenderedPack(blob),p);
 const jsx=readFileSync(new URL("RenderedAnatomyView.jsx",import.meta.url),"utf8"),main=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8");
 assert.ok(jsx.includes('getContext("2d")')&&!jsx.includes('getContext("webgl')&&!jsx.includes("requestAnimationFrame"));
 assert.ok(main.includes('["rendered","Rendered"]')&&!main.includes('import("./BodyParts3DView.jsx")'));
 for(const code of [jsx,main])assert.doesNotThrow(()=>transformSync(code,{loader:"jsx"}));
});

import {nativeAnatomyBlob,downloadRenderedPack,RENDERED_PACK_URL} from "./bodyparts2dPack.js";
test("native anatomy download bypasses browser CORS and validates binary response",async()=>{
 const bytes=new Uint8Array(await new Response(new Blob(["anatomy test"]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
 const data=btoa(String.fromCharCode(...bytes)).replace(/(.{12})/g,"$1\n");
 const response={status:200,data};
 assert.deepEqual(new Uint8Array(await nativeAnatomyBlob(response).arrayBuffer()),bytes);
 assert.throws(()=>nativeAnatomyBlob({status:404,data}));
 assert.throws(()=>nativeAnatomyBlob({status:200,data:btoa("<html>Not a pack</html>")}));
 assert.throws(()=>nativeAnatomyBlob({status:200,data:{message:"Not a file"}}));
 const ctrl=new AbortController(),updates=[];
 const result=await downloadRenderedPack(ctrl.signal,(n,total)=>updates.push([n,total]),{native:true,request:async opts=>{assert.equal(opts.url,RENDERED_PACK_URL);assert.equal(opts.responseType,"arraybuffer");return response},fetcher:()=>{throw Error("Do not call WebView fetch")}});
 assert.deepEqual(new Uint8Array(await result.arrayBuffer()),bytes);
 assert.deepEqual(updates,[[0,0],[bytes.length,bytes.length]]);
 await assert.rejects(()=>downloadRenderedPack(ctrl.signal,()=>{},{native:true,request:async()=>{ctrl.abort();return response}}),{name:"AbortError"});
 const web=await downloadRenderedPack(new AbortController().signal,()=>{},{native:false,fetcher:async()=>new Response(bytes)});
 assert.deepEqual(new Uint8Array(await web.arrayBuffer()),bytes);
});

import {FULL_BODY_ROLES,REQUIRED_FULL_ROLES,FULL_BODY_VIEWS,viewsForPack,rolesForPack} from "./bodyparts2dPack.js";
test("full-body rendered data requires skeleton provenance, lower-body roles and six angles while preserving chest reader",()=>{
 const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAQ0KPbQAAAAASUVORK5CYII=";
 const roles=REQUIRED_FULL_ROLES, layers=roles.map(role=>({role,x:0,y:0,w:1,h:1,image:png,edge:png}));
 const coverage=Object.fromEntries(roles.map(r=>[r,[{fma:"FMA1",element:"FJ1",name:r}]]));
 coverage.bone=[52734,52735,52748,52788,52789,16586,16587,24474,24475,24477,24478,24480,24481,23464,23465,23467,23468].map(id=>({fma:"FMA"+id,element:"FJ"+id,name:"bone"}));
 const p={schema:2,source:"BodyParts3D 4.0",region:"full-body",attribution:PACK_ATTRIBUTION,width:960,height:960,roles,coverage,missingRoles:FULL_BODY_ROLES.filter(r=>!roles.includes(r)),views:FULL_BODY_VIEWS.map(([id])=>({id,layers}))};
 assert.equal(validateRenderedPack(p),p);assert.equal(viewsForPack(p).length,6);assert.equal(rolesForPack(p),roles);
 const hd={...p,schema:3,width:1920,height:1920};assert.equal(validateRenderedPack(hd),hd);assert.equal(viewsForPack(hd).length,6);assert.equal(rolesForPack(hd),roles);assert.throws(()=>validateRenderedPack({...hd,width:960,height:960}));assert.throws(()=>validateRenderedPack({...p,width:1920,height:1920}));
 assert.throws(()=>validateRenderedPack({...p,coverage:{...coverage,bone:coverage.bone.slice(1)}}));
 assert.throws(()=>validateRenderedPack({...p,missingRoles:[]}));
 assert.equal(preferredRenderedView(id=>id==="gluteMax"?5:0),"back");
 assert.equal(preferredRenderedView(id=>id==="vastLat"?5:0),"front");
 assert.doesNotThrow(()=>transformSync(readFileSync(new URL("RenderedAnatomyView.jsx",import.meta.url),"utf8"),{loader:"jsx"}));
});

import {ABILITIES,GOALS,exerciseBenefits,goalExposure,goalSuggestions} from "./functionalTraining.js";
test("functional training distinguishes potential benefits, recorded exposure and missing coverage",()=>{
 assert.ok(exerciseBenefits("Single-leg Romanian Deadlift").abilities.includes("singleLeg"));
 assert.ok(exerciseBenefits("Wall Handstand").abilities.includes("wrist"));
 assert.equal(exerciseBenefits("Unknown custom movement"),null);
 assert.ok(GOALS.every(g=>g[2].every(a=>Object.hasOwn(ABILITIES,a))));
 const row={id:"a",type:"strength",name:"Bird Dog",reps:10,day:"2026-12-20",createdAt:"2026-12-20T12:00:00Z"};
 const exposure=goalExposure([row,row,{...row,id:"b"},{...row,id:"c",name:"Single-leg Calf Raise",setType:"warmup"},{...row,id:"d",day:"2026-12-21",createdAt:"2026-12-24T12:00:00Z"}],{from:"2026-12-19",to:"2026-12-23",now:Date.parse("2026-12-23T13:00:00Z")});
 assert.equal(exposure.trunk,1);assert.equal(exposure.ankle,undefined);
 assert.ok(goalSuggestions(["handstand"],exposure).every(e=>e.missing.length&&!e.missing.includes("trunk")));
 assert.deepEqual(goalSuggestions([],exposure),[]);
 assert.doesNotThrow(()=>transformSync(readFileSync(new URL("FunctionalTraining.jsx",import.meta.url),"utf8"),{loader:"jsx"}));
});

test("compact gym layout keeps one pinned header and inputs before technique and muscle detail",()=>{
 const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const gym=read("GymWorkout.jsx"),journal=read("ExerciseJournal.jsx"),workout=read("WorkoutDetails.jsx"),tech=read("PulldownTechnique.jsx"),rendered=read("RenderedAnatomyView.jsx");
 assert.ok(gym.includes("createPortal(headerControls,headerTarget)")&&gym.includes('aria-label="Add exercises"')&&gym.includes('role="timer"'));
 assert.ok(gym.includes('aria-label="Session duration"')&&gym.includes('<strong>Workout</strong>')&&workout.includes("ft-gym-scroll")&&gym.includes("createPortal(addBar,footerTarget)"));
 assert.ok(gym.includes("ft-gym-start-time")&&journal.includes("gymHeaderTarget"));
 assert.ok(gym.indexOf('<div className="ft-gym-table">')<gym.indexOf('<PulldownTechnique compact name={e.name}'));
 assert.ok(gym.indexOf('<PulldownTechnique compact name={e.name}')<gym.indexOf('<MuscleSummary profile='));
 assert.ok(gym.includes("setLines(n=>n%3+1)")&&gym.includes("onCollapse={()=>{setFigureOpen(null);setMuscleOpen(null)}}"));
 assert.ok(tech.includes('draft:changeVariant(name,x.draft,x.id,value)')&&tech.includes("ft-technique-square"));
 assert.ok(rendered.indexOf("infoOpen&&<div")<rendered.indexOf("Manage anatomy downloads"));
 for(const file of ["GymWorkout.jsx","ExerciseJournal.jsx","WorkoutDetails.jsx","PulldownTechnique.jsx","TechniqueIcon.jsx","RenderedAnatomyView.jsx"])assert.doesNotThrow(()=>transformSync(read(file),{loader:"jsx"}));
});

test("tempo and contraction focus are optional, validated and distinguish comparable technique",()=>{
 const name="Lat Pulldown",old=defaultVariant(name);
 assert.deepEqual(normalizeVariant(name,old),old);
 const v=changeVariant(name,old,"tempo","3-1-1-0"),focused=changeVariant(name,v,"focus","eccentric");
 assert.equal(focused.tempo,"3-1-1-0");assert.equal(focused.focus,"eccentric");
 assert.notEqual(variantKey(name,old),variantKey(name,focused));
 assert.equal(normalizeVariant(name,{...old,tempo:"21-1-1-0"}),null);
 assert.equal(normalizeVariant(name,{...old,focus:"invalid"}),null);
 assert.deepEqual(normalizeVariant("My custom row",{tempo:"2-0-2-0",focus:"isometric"}),{tempo:"2-0-2-0",focus:"isometric"});
});

import {discardGymSessionRows} from "./gymWorkoutModel.js";
test("discard only removes newly logged sets from the selected workout",()=>{
 const w={id:"a",workoutType:"strength",startMs:Date.parse("2026-01-01T12:00:00Z"),endMs:Date.parse("2026-01-01T13:00:00Z")};
 const other={...w,id:"b",startMs:w.startMs-3600000,endMs:w.endMs-3600000};
 const draft={name:"Lat Pulldown",loadType:"external",kg:20,reps:8};
 const row=(workout,id,minutes)=>makeExerciseRow({w:workout,draft,id,now:new Date(w.startMs+minutes*60000)});
 const baseline=row(w,"prior",0),added=row(w,"added",2),unrelated=row(other,"other",3),all=[baseline,added,unrelated],plan={startedAt:w.startMs+60000,discardBaseline:[baseline.id]};
 assert.deepEqual(discardGymSessionRows(all,w,null,plan),[baseline,unrelated]);
 assert.throws(()=>discardGymSessionRows(all,w,null,{startedAt:plan.startedAt}),/safe discard baseline/);
});

import {REGIONAL_GROUPS,preferredFocusGroup,focusAngle,regionCrop} from "./anatomyRegionalFocus.js";
test("rendered anatomy close-ups cover every catalogue group with appropriate automatic focus",()=>{
 assert.deepEqual(REGIONAL_GROUPS.slice(1).map(g=>g[0]),MUSCLE_GROUPS.map(g=>g[0]));
 assert.equal(preferredFocusGroup(id=>muscleProfile("Bench Press (Barbell)").roles[id]),"chest");
 assert.equal(preferredFocusGroup(id=>muscleProfile("Lat Pulldown").roles[id]),"back");
 assert.equal(preferredFocusGroup(id=>muscleProfile("Leg Extension").roles[id]),"quads");
 assert.equal(preferredFocusGroup(id=>muscleProfile("Seated Calf Raise").roles[id]),"calves");
 assert.equal(preferredFocusGroup(()=>0),"full");
 assert.equal(focusAngle("chest","pecMinor"),"front");
 assert.equal(focusAngle("back","lats"),"back");
 assert.equal(focusAngle("shoulders","deltRear"),"back");
 assert.equal(focusAngle("shoulders","deltFront"),"front");
 assert.equal(focusAngle("calves","soleus"),"back");
 for(const [group,,heads] of MUSCLE_GROUPS){
  const layers=heads.map(([role],i)=>({role,x:100+i*12,y:200+i*8,w:25,h:50}));
  const crop=regionCrop({layers:[...layers,{role:"bone",x:0,y:0,w:960,h:960}]},960,960,group);
  assert.equal(crop.available,true,group);
  assert.ok(crop.w<960&&crop.h<960,group);
  for(const l of layers)assert.ok(crop.x<=l.x&&crop.y<=l.y&&crop.x+crop.w>=l.x+l.w&&crop.y+crop.h>=l.y+l.h,group);
  assert.ok(["front","back"].includes(focusAngle(group,null)));
 }
 assert.deepEqual(regionCrop({layers:[]},640,640,"glutes"),{x:0,y:0,w:640,h:640,available:false});
 assert.deepEqual(regionCrop({layers:[]},1920,1920,"full"),{x:0,y:0,w:1920,h:1920,available:true});
 const crop=regionCrop({layers:[{role:"pecClav",x:0,y:1900,w:20,h:20}]},1920,1920,"chest");
 assert.ok(crop.x===0&&crop.y+crop.h===1920&&crop.available);
 const rendered=readFileSync(new URL("RenderedAnatomyView.jsx",import.meta.url),"utf8"),main=readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8");
 assert.ok(rendered.includes('aria-label="Anatomical region"')&&rendered.includes('ctx.translate(-crop.x,-crop.y)')&&rendered.includes('width={crop.w} height={crop.h}'));
 assert.ok(main.includes('autoGroup={autoGroup}')&&main.includes('onInspect={onInspect} autoFocus'));
 assert.doesNotThrow(()=>transformSync(rendered,{loader:"jsx"}));
 assert.doesNotThrow(()=>transformSync(main,{loader:"jsx"}));
});

import {ECORCHE_ATTRIBUTION,ECORCHE_REVISION,COMPLETE_PACK_URL} from "./bodyparts2dPack.js";
test("complete anatomy accepts all catalogue roles and explicit supplemental provenance, rejects partial or misattributed packs",()=>{
 const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAQ0KPbQAAAAASUVORK5CYII=";
 const roles=FULL_BODY_ROLES, layers=roles.map(role=>({role,x:0,y:0,w:1,h:1,image:png,edge:png}));
 assert.deepEqual(new Set(roles.filter(r=>r!=="bone")),new Set(MUSCLE_GROUPS.flatMap(g=>g[2].map(([id])=>id))));
 const coverage=Object.fromEntries(roles.map(r=>[r,[{fma:"FMA1",element:"FJ1",name:r}]]));
 coverage.bone=[52734,52735,52748,52788,52789,16586,16587,24474,24475,24477,24478,24480,24481,23464,23465,23467,23468].map(id=>({fma:"FMA"+id,element:"FJ"+id,name:"bone"}));
 for(const [i,r] of ["lats","erectors","multifidus","rectus","internalOblique","transverse"].entries())coverage[r]=[{element:"ecorche-node-"+i,name:r,dataset:"Ecorche",upstream:"Z-Anatomy"}];
 const p={schema:4,source:"BodyParts3D 4.0 + Ecorche",attribution:ECORCHE_ATTRIBUTION,licence:"CC BY-SA 4.0",ecorcheRevision:ECORCHE_REVISION,region:"full-body",width:1920,height:1920,roles,coverage,missingRoles:[],views:FULL_BODY_VIEWS.map(([id])=>({id,layers}))};
 assert.equal(validateRenderedPack(p),p);
 assert.equal(rolesForPack(p).length,55);
 assert.equal(viewsForPack(p).length,6);
 assert.throws(()=>validateRenderedPack({...p,licence:"CC BY 4.0"}));
 assert.throws(()=>validateRenderedPack({...p,ecorcheRevision:"unverified"}));
 assert.throws(()=>validateRenderedPack({...p,roles:roles.filter(r=>r!=="lats"),missingRoles:["lats"]}));
 assert.throws(()=>validateRenderedPack({...p,coverage:{...coverage,lats:[{element:"ecorche-node-0",name:"Latissimus dorsi",dataset:"Unknown",upstream:"Z-Anatomy"}]}}));
 assert.throws(()=>validateRenderedPack({...p,coverage:{...coverage,pecClav:coverage.lats}}));
 assert.ok(COMPLETE_PACK_URL.endsWith("bodyparts2d-full-body-v3.json.gz"));
 const jsx=readFileSync(new URL("RenderedAnatomyView.jsx",import.meta.url),"utf8");
 assert.ok(jsx.includes("Download complete anatomy")&&jsx.includes("ECORCHE_ATTRIBUTION"));
 assert.doesNotThrow(()=>transformSync(jsx,{loader:"jsx"}));
});

import {OLYMPIC_LIFTS,OLYMPIC_ALIASES,isOlympicExercise} from "./olympicWeightlifting.js";
import {gymLibrary as olympicGymLibrary} from "./gymWorkoutModel.js";
import {workoutOptions as olympicWorkoutOptions} from "./workoutPlannerModel.js";
test("Olympic catalogue maps lifts, variants, aliases and benefits without conflating catch depths",()=>{
 const library=olympicGymLibrary([]);
 for(const e of OLYMPIC_LIFTS){
  assert.ok(library.some(x=>x.name===e.name&&x.muscle==="Olympic weightlifting"&&x.loadType==="external"));
  const p=muscleProfile(e.name);
  assert.ok(p&&Object.keys(p.roles).length>=3,e.name);
  assert.ok(supportsVariant(e.name),e.name);
  assert.ok(exerciseBenefits(e.name).abilities.includes("strength"),e.name);
  const v=defaultVariant(e.name);
  for(const [id,,opts] of variantFields(e.name))for(const [value] of opts){
   const next=changeVariant(e.name,v,id,value);
   assert.ok(muscleProfile(e.name,next),e.name);
  }
 }
 for(const [alias,name] of OLYMPIC_ALIASES)assert.equal(muscleProfile(alias).name,name);
 assert.ok(muscleProfile("Clean").detail.vastLat>muscleProfile("Power Clean").detail.vastLat);
 assert.ok(muscleProfile("Snatch").detail.vastLat>muscleProfile("Power Snatch").detail.vastLat);
 assert.ok(muscleProfile("Clean and Press").detail.deltFront>muscleProfile("Clean").detail.deltFront);
 assert.ok(!muscleProfile("Clean Pull").detail.triLateral);
 assert.equal(isOlympicExercise("Push Press"),true);
 assert.equal(isOlympicExercise("Front Squat"),true);
 assert.ok(supportsVariant("Deadlift")&&supportsVariant("RDL"));
 assert.equal(defaultVariant("RDL").style,"romanian");
 const plan=olympicWorkoutOptions([],{day,now:+now,focus:"olympic"});
 assert.ok(plan.options.length&&plan.options.every(e=>isOlympicExercise(e.name)));
 assert.ok(olympicWorkoutOptions([],{day,now:+now,focus:"balanced"}).options.every(e=>!OLYMPIC_LIFTS.some(x=>x.name===e.name)));
});

import {applyGymTechniqueScope} from "./gymWorkoutModel.js";
test("technique scope preserves previous sets by default and only corrects the selected exercise in this session",()=>{
 const name="Deadlift (Barbell)",before=defaultVariant(name),after=changeVariant(name,before,"grip","hook");
 const a=makeRatedGymSet(w,event,{name,variant:before},{id:"scope-a",loadType:"external",kg:65,reps:6},now);
 const b=makeRatedGymSet(w,event,{name,variant:before},{id:"scope-b",loadType:"external",kg:75,reps:4},now);
 const c=make({name:"Front Squat",loadType:"external",kg:50,reps:5},"scope-c");
 const old={...a,id:"scope-old",sessionKeys:["event:other","calendar-exercise:other"]};
 const rows=[a,b,c,old];
 assert.equal(applyGymTechniqueScope(rows,w,event,name,{variant:after},"future"),rows);
 const updated=applyGymTechniqueScope(rows,w,event,name,{variant:after},"all");
 assert.deepEqual(updated,[{...a,variant:after},{...b,variant:after},c,old]);
 assert.deepEqual(a.variant,before);
 const cleared=applyGymTechniqueScope(updated,w,event,name,{},"all");
 assert.equal(cleared[0].variant,undefined);
 assert.deepEqual(cleared.slice(2),[c,old]);
 assert.throws(()=>applyGymTechniqueScope(rows,w,event,name,{variant:after},"unknown"));
 const jsx=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8");
 assert.ok(jsx.includes("Future sets only")&&jsx.includes("All sets in this workout")&&jsx.includes("await updateWorkoutTechnique"));
 assert.ok(!jsx.includes("Finish live controls before changing the exercise technique"));
 assert.doesNotThrow(()=>transformSync(jsx,{loader:"jsx"}));
});
test("native technique metadata patch is independent of rest, load and queue history",()=>{
 const java=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControls.java",import.meta.url),"utf8");
 const patch=java.slice(java.indexOf("static synchronized void updateTechnique"),java.indexOf("static synchronized void selectGym"));
 assert.ok(patch.includes("sessionStart(s)!=expectedStart")&&patch.includes("techniqueOverrides")&&patch.includes('s.put("revision"')&&patch.includes("commit(c,s,queue(c))"));
 assert.ok(!patch.includes('s.put("startedAt"')&&!patch.includes('s.put("restStart"')&&!patch.includes('s.put("index"'));
 assert.ok(java.includes("applyTechnique(row,old)")&&java.includes("applyTechnique(row,overrides.getJSONObject"));
});

import {missingActiveRenderedRoles,frontSkullOverlay} from "./bodyparts2dPack.js";
test("horizontal row aliases map lats and omitted render geometry is reported separately",()=>{for(const name of ["Horizontal Row","Horizontal Rows","Seated Row","Machine Row","Seated Cable Row","Horizontal Cable Row"]){const profile=muscleProfile(name);assert.equal(profile.pattern,"Horizontal pull");assert.ok(profile.detail.lats>=4);assert.ok(profile.detail.teresMajor>=3);assert.ok(profile.detail.biLong>=3)}const profile=muscleProfile("Horizontal Row"),band=id=>profile.detail[id]||0,old={schema:2,roles:REQUIRED_FULL_ROLES};assert.ok(missingActiveRenderedRoles(old,band,["lats","trapMiddle","rhomboids"]).includes("lats"));assert.deepEqual(missingActiveRenderedRoles({schema:4,roles:FULL_BODY_ROLES},band),[]);});
test("legacy anterior skull overlay is bounded to the head region and does not affect rear or torso-only renders",()=>{const bone={role:"bone",x:100,y:14,w:500,h:900};assert.deepEqual(frontSkullOverlay({id:"front"},bone,true),{x:100,y:14,w:500,h:126});assert.equal(frontSkullOverlay({id:"back"},bone,true),null);assert.equal(frontSkullOverlay({id:"front"},bone,false),null);assert.equal(frontSkullOverlay({id:"front"},null,true),null);const src=readFileSync(new URL("RenderedAnatomyView.jsx",import.meta.url),"utf8");assert.ok(src.indexOf("const chosen=layers.find")<src.indexOf("skull=frontSkullOverlay"));assert.doesNotThrow(()=>transformSync(src,{loader:"jsx"}));});

test("unsupported bent-over rows include lower-body bracing without crediting direct leg work",()=>{const p=muscleProfile("Bent-over Row (Barbell)");for(const id of ["gluteMax","bfLong","semiT","semiM","vastLat","vastMed","rectus","transverse"])assert.equal(p.detail[id],1,id);assert.equal(p.roles.glutes,1);assert.equal(p.roles.quads,1);assert.equal(p.roles.hamstrings,1);assert.ok(p.detail.lats>=4);const chest=muscleProfile("Chest-supported Dumbbell Row");assert.equal(chest.detail.bfLong,undefined);assert.equal(chest.detail.gluteMax,undefined);});

test("calisthenics names resolve to bodyweight exercises with meaningful muscle roles",()=>{for(const n of ["press up","press ups","press-up","press-ups","push ups"])assert.equal(muscleProfile(n).name,"Push-up");for(const n of ["Archer Push-up","Ring Dip","Muscle-up","Scapular Pull-up","Ring Row","Shrimp Squat","Reverse Nordic Curl","Dragon Flag","Mountain Climber","Burpee"]){const p=muscleProfile(n);assert.equal(p.loadType,"bodyweight",n);assert.ok(Object.values(p.detail).some(v=>v>=4),n)}const p=muscleProfile("Muscle-up");assert.ok(p.detail.lats>=4&&p.detail.triLateral>=4&&p.detail.pecStern>=4);assert.equal(muscleProfile("Scapular Push-up").detail.serratus,5);});

import {isTimedHold,validHoldSeconds,elapsedHoldSeconds,holdHistory} from "./calisthenicsModel.js";
test("static hold names use seconds and clock measures actual elapsed time",()=>{assert.equal(isTimedHold("Front Lever"),true);assert.equal(isTimedHold("Push-up"),false);assert.equal(isTimedHold("L sit"),true);assert.equal(elapsedHoldSeconds(1000,14300),13);assert.equal(validHoldSeconds(0),false);assert.equal(validHoldSeconds(60),true);assert.equal(validHoldSeconds(3601),false);assert.ok(muscleProfile("Tuck Planche").detail.deltFront>=4);assert.ok(muscleProfile("Front Lever").detail.lats>=4);assert.equal(holdHistory([{type:"strength",name:"Front Lever",loadType:"bodyweight",day:"2026-12-30",holdSeconds:12},{type:"strength",name:"Front Lever",loadType:"bodyweight",day:"2026-12-30",holdSeconds:20}],"Front Lever")[0].seconds,20);});
test("timed holds do not manufacture repetitions or contribute to repetition-volume totals",()=>{const p={type:"strength",id:"hold-a",name:"Front Lever",loadType:"bodyweight",kg:null,holdSeconds:23,day:"2026-12-30",createdAt:"2026-12-30T10:00:00Z"};const r=muscleTraining([p],{from:p.day,to:p.day,now:Date.parse("2026-12-31")});assert.equal(r.total,0);assert.equal(r.timedHolds,1);assert.equal(r.holdSeconds,23);assert.equal(r.holdGroups.back,23);});

test("static hold records survive validated sync without fake reps, reject invalid time or dynamic tempo",()=>{const r=make({name:"Front Lever",loadType:"bodyweight",holdSeconds:"19"},"hold-sync");assert.equal(r.holdSeconds,19);assert.equal(Object.hasOwn(r,"reps"),false);assert.equal(strengthSummary([r]).reps,0);assert.equal(strengthSummary([r]).holdSeconds,19);assert.throws(()=>make({name:"Front Lever",loadType:"bodyweight",holdSeconds:"0"}));assert.equal(make({name:"Push-up",loadType:"bodyweight",holdSeconds:"10"}).holdSeconds,10);assert.throws(()=>make({name:"Front Lever",loadType:"bodyweight",holdSeconds:"19",variant:{tempo:"2-0-2-0"}}));assert.throws(()=>validateExerciseRows([{...r,reps:1}]));const p=makeRecordPacket({seedId:"seed",collection:"exerciseJournal",parent:null,before:[],after:[r]});assert.deepEqual(decodeCollection([{id:"rev",value:p}],"seed","exerciseJournal").records,[r]);});
test("hold progression does not mix different loads or technique records",()=>{const r={type:"strength",name:"Front Lever",loadType:"external",kg:5,day:"2026-12-30",holdSeconds:15};assert.equal(holdHistory([r,{...r,kg:10,holdSeconds:40},{...r,variant:{focus:"isometric"},holdSeconds:50}],"Front Lever","external",5)[0].seconds,15)});

import {exerciseMeasurement,changeExerciseMeasurement,preferredMeasurement,rememberMeasurement,recordMeasurement} from "./calisthenicsModel.js";
test("exercise units can be overridden without relabelling completed records or converting drafts",()=>{const e={name:"Dead Hang",sets:[{id:"done",reps:"10"},{id:"next",reps:"8"}],measurement:"reps"};const next=changeExerciseMeasurement(e,"time",["done"]);assert.equal(exerciseMeasurement(next),"time");assert.deepEqual(next.sets[0],e.sets[0]);assert.equal(next.sets[1].holdSeconds,"");assert.equal(next.sets[1].reps,"8");assert.equal(changeExerciseMeasurement(next,"reps",["done"]).sets[1].reps,"8");assert.throws(()=>changeExerciseMeasurement({...next,sets:[{id:"run",holdStartedAt:1000}]},"reps"));const r=make({name:"Dead Hang",loadType:"bodyweight",reps:8},"old-reps"),h=make({name:"Dead Hang",loadType:"bodyweight",holdSeconds:30},"new-hold");assert.equal(recordMeasurement(r),"reps");assert.equal(recordMeasurement(h),"time");assert.deepEqual(validateExerciseRows([r,h]),[r,h]);assert.equal(gymSetDraft(next,{loadType:"bodyweight",reps:"8",holdSeconds:"30"}).holdSeconds,"30");assert.equal(gymSetDraft({...next,measurement:"reps"},{loadType:"bodyweight",reps:"8",holdSeconds:"30"}).reps,"8");const data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};assert.equal(preferredMeasurement("Dead Hang",store),"time");rememberMeasurement("Dead Hang","reps",store);assert.equal(preferredMeasurement("Dead Hang",store),"reps");});
