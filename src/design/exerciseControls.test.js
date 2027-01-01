import test from "node:test";import assert from "node:assert/strict";import {exerciseControlsConfig,mergeQueuedExerciseRows} from "./exerciseControlsModel.js";import {calendarExercise} from "./exerciseJournal.js";import {readFileSync} from "node:fs";import {transformSync} from "esbuild";
const day="2026-12-20",event={id:"gym",title:"Gym",date:day,startTime:"10:00",endTime:"11:00"},w=calendarExercise(event,day),now=new Date(day+"T10:30:00"),draft={name:"Row",kg:"30",reps:"8",loadType:"external"};
test("live controls use explicit valid set and preserve identity for previous exercises",()=>{const a=exerciseControlsConfig(w,event,draft,[],2.5,now);assert.equal(a.templates[0].kg,30);assert.deepEqual(a.templates[0].sessionKeys,["event:gym","calendar-exercise:gym"]);assert.throws(()=>exerciseControlsConfig(w,event,{...draft,kg:""},[],2.5,now));assert.throws(()=>exerciseControlsConfig(w,event,draft,[],0,now));});
test("native queue replay is idempotent and cannot overwrite edited rows",()=>{const a=exerciseControlsConfig(w,event,draft,[],2.5,now),r={...a.templates[0],id:"native-id"};const m=mergeQueuedExerciseRows([], [r]);assert.equal(m.rows.length,1);assert.deepEqual(m.ack,["native-id"]);assert.deepEqual(mergeQueuedExerciseRows([{...r,reps:9}],[r]).rows,[{...r,reps:9}]);assert.throws(()=>mergeQueuedExerciseRows([],[{...r,reps:0}]));});
test("native control components compile and queue commit is synchronous",()=>{for(const name of ["ExerciseControlPanel.jsx","ExerciseJournal.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));const java=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControls.java",import.meta.url),"utf8");assert.match(java,/putString\("state",s\.toString\(\)\)\.putString\("queue",q\.toString\(\)\)\.commit\(\)/);assert.match(java,/FLAG_IMMUTABLE/);assert.match(java,/VISIBILITY_SECRET/);});

import {recentWorkoutDrafts} from "./exerciseControlsModel.js";
import {EXERCISE_KEY,readExerciseRowsStrict,writeExerciseRows} from "./exerciseJournal.js";
test("recent setup reuses real weights without logging a set or copying old notes",()=>{const r={...exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],id:"old",notes:"last session",startMs:w.startMs-60000};assert.deepEqual(recentWorkoutDrafts(w,[r]),[{name:"Row",loadType:"external",kg:"30",reps:"8",notes:""}]);assert.deepEqual(recentWorkoutDrafts(w,[{...r,startMs:w.startMs+60000}]),[]);});
test("corrupt persisted exercise journal cannot be silently overwritten",()=>{let raw="{bad";const storage={getItem:key=>key===EXERCISE_KEY?raw:null,setItem:(key,value)=>{if(key===EXERCISE_KEY)raw=value;}};assert.throws(()=>readExerciseRowsStrict(storage));assert.throws(()=>writeExerciseRows([],storage));assert.equal(raw,"{bad");});
test("workout start controls appear before manual set logging",()=>{const ui=readFileSync(new URL("ExerciseJournal.jsx",import.meta.url),"utf8");assert.ok(ui.indexOf("<ExerciseControlPanel")<ui.indexOf('aria-label={gym?"Add gym set"'));});

import {makeGymRoutine,validateGymRoutines,GYM_ROUTINE_KEY} from "./gymRoutines.js";
import {GROUP_COLLECTIONS,STORAGE_KEYS} from "../services/recordExchangeCore.js";
import {AUTO_KEYS} from "../services/driveAutoPayload.js";
import {RESTORE_GROUPS} from "../services/selectiveRestore.js";
test("routine retains order, explicit loads and rest target without creating logged rows",()=>{const routine=makeGymRoutine({id:"r",name:"Upper",exercises:[draft,{name:"Push ups",loadType:"bodyweight",reps:12}],step:2.5,restSeconds:75});const a=exerciseControlsConfig(w,event,draft,[],2.5,now,{routine,restSeconds:75});assert.deepEqual(a.templates.map(x=>x.name),["Row","Push ups"]);assert.equal(a.templates[1].kg,null);assert.equal(a.restSeconds,75);assert.throws(()=>validateGymRoutines([{...routine,restSeconds:601}]));assert.ok(GROUP_COLLECTIONS.health.includes("gymRoutines"));assert.equal(STORAGE_KEYS.gymRoutines,GYM_ROUTINE_KEY);assert.ok(AUTO_KEYS.includes(GYM_ROUTINE_KEY));assert.ok(RESTORE_GROUPS.health.keys.includes(GYM_ROUTINE_KEY));});
test("notification undo is limited to unclaimed entries; rest clock uses elapsed time",()=>{const java=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControls.java",import.meta.url),"utf8");assert.match(java,/claimQueue[\s\S]*?s\.remove\("undoId"\)/);assert.match(java,/case "undo"/);assert.match(java,/setChronometer/);for(const name of ["GymRoutinePanel.jsx","QuickWorkoutStart.jsx","ExerciseControlPanel.jsx","CalendarAddMenu.jsx","AddBranchMenu.jsx","../App.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));});

import {validExerciseDay} from "./exerciseJournal.js";
test("recorded civil exercise day survives timezone change",()=>{assert.equal(validExerciseDay("2026-12-20",Date.parse("2026-12-19T11:00:00Z")),true);assert.equal(validExerciseDay("2026-12-20",Date.parse("2026-12-21T11:00:00Z")),true);assert.equal(validExerciseDay("2026-02-30",Date.parse("2026-03-01T11:00:00Z")),false);assert.equal(validExerciseDay("2026-12-20",Date.parse("2026-12-23T11:00:00Z")),false);});

import {deferredWorkoutConfig} from "./exerciseControlsModel.js";
test("start-first config has identity without any fake gym set",()=>{const cfg=deferredWorkoutConfig(w,event,[],now);assert.equal(cfg.deferSelection,true);assert.deepEqual(cfg.templates,[]);assert.deepEqual(cfg.sessionKeys,["event:gym","calendar-exercise:gym"]);assert.equal(cfg.startMs,w.startMs);const recent={...exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],id:"previous",startMs:w.startMs-60000};assert.equal(deferredWorkoutConfig(w,event,[recent],now).templates[0].name,"Row");});
test("Live Updates use standard template with explicit promotion and preserve custom fallback",()=>{const java=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControls.java",import.meta.url),"utf8");const manifest=readFileSync(new URL("../../android/app/src/main/AndroidManifest.xml",import.meta.url),"utf8");assert.match(manifest,/POST_PROMOTED_NOTIFICATIONS/);assert.match(java,/android\.requestPromotedOngoing/);assert.match(java,/if\(live\)\{[\s\S]*?\}else b\.setStyle\(new Notification\.DecoratedCustomViewStyle/);assert.match(java,/if\(!configured\(s\)\)/);assert.match(java,/getActiveNotifications/);});

import {workoutRoutineOptions} from "./exerciseControlsModel.js";
test("target range is optional, independent of actual reps, and recalled from saved sets and routines",()=>{const d={...draft,repMin:"8",repMax:"12",reps:"6"};const row=exerciseControlsConfig(w,event,d,[],2.5,now).templates[0];assert.equal(row.reps,6);assert.equal(row.repMin,8);assert.equal(row.repMax,12);assert.throws(()=>exerciseControlsConfig(w,event,{...d,repMin:13},[],2.5,now));assert.throws(()=>exerciseControlsConfig(w,event,{...d,repMax:""},[],2.5,now));assert.equal(recentWorkoutDrafts(w,[{...row,startMs:w.startMs-60000}])[0].repMax,12);const r=makeGymRoutine({id:"r2",name:"Upper",exercises:[d]});assert.equal(workoutRoutineOptions(w,event,[r],now)[0].templates[0].repMin,8);assert.equal(deferredWorkoutConfig(w,event,[],now,[r]).routineOptions.length,1);assert.equal(mergeQueuedExerciseRows([],[{...row,id:"native-range"}]).rows[0].repMax,12);});
test("notification opens a private exercise picker directly and reconfiguration checks revision",()=>{const java=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControls.java",import.meta.url),"utf8");const picker=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/WorkoutPickerActivity.java",import.meta.url),"utf8");assert.match(java,/PendingIntent.getActivity\(c,59173/);assert.match(java,/revision!=s.optLong\("revision"\)/);assert.match(picker,/ExerciseControls.selectGym/);assert.match(picker,/Choose routine/);assert.match(picker,/Target rep range/);assert.doesNotMatch(picker,/ExerciseControls.control\(/);});

import {gymLibrary,lastGymSets,makeGymPlanExercise,mergePlanExercises,reconcileGymSets,makeCompletedGymSet,addGymSet} from "./gymWorkoutModel.js";
test("gym picker groups only the latest prior session and keeps suggested sets unrecorded",()=>{const prior=exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],old={...prior,id:"old",startMs:w.startMs-86400000,createdAt:"2026-12-19T10:00:00Z"},newer={...prior,id:"new",startMs:w.startMs-3600000,createdAt:"2026-12-20T09:00:00Z"},second={...newer,id:"second",reps:10,createdAt:"2026-12-20T09:01:00Z"};let i=0;const plan=makeGymPlanExercise({name:"Row",loadType:"external"},[old,newer,second],w,()=>String(++i));assert.equal(plan.sets.length,2);assert.equal(plan.sets[1].reps,"10");assert.equal(lastGymSets([old,newer,second],"Row",w.startMs).length,2);assert.equal(reconcileGymSets(plan,[]).every(s=>!s.actual),true);const recorded=makeCompletedGymSet(w,event,plan,plan.sets[1],now);assert.equal(recorded.reps,10);const native={...recorded,id:"native",createdAt:"2026-12-20T10:31:00Z"};const combined=reconcileGymSets(plan,[native,recorded]);assert.equal(combined[0].actual.id,"native");assert.equal(combined[1].actual.id,recorded.id);assert.equal(mergePlanExercises([plan],[{name:" row "}],[],w).length,1);assert.equal(addGymSet(plan,[],()=>"third").sets.length,3);assert.ok(gymLibrary([prior]).some(e=>e.name==="Row"));});
test("gym workout and library components parse",()=>{for(const name of ["GymWorkout.jsx","GymExerciseIcon.jsx","ExerciseJournal.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));});

test("gym workout icon imports exist in the installed lucide-react package",async()=>{const icons=await import("lucide-react");const source=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8");const match=source.match(/import\s*\{([^}]+)\}\s*from\s*["']lucide-react["']/);assert.ok(match);for(const name of match[1].split(",").map(s=>s.trim()))assert.ok(icons[name]??icons.default?.[name],"Missing lucide-react export: "+name);});

test("gym hierarchy keeps one start action, information on demand and a single rest control per exercise",()=>{const src=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),panel=readFileSync(new URL("ExerciseControlPanel.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("GymWorkout.css",import.meta.url),"utf8");assert.equal((src.match(/onClick=\{start\}/g)||[]).length,1);assert.match(src,/infoOpen&&<div className="ft-gym-help"/);assert.match(src,/liveOpen&&<ExerciseControlPanel[^>]*embeddedGym/);assert.match(src,/optionsId===s.id&&<div className="ft-gym-set-options"/);assert.match(src,/ft-gym-library-footer/);assert.match(src,/ft-gym-filter-chips/);assert.doesNotMatch(src,/className="ft-gym-rest-divider"/);assert.match(panel,/!embeddedGym&&<div className="ft-swim-row"/);assert.match(css,/var\(--gym-on-primary/);for(const name of ["GymWorkout.jsx","ExerciseControlPanel.jsx","GymExerciseIcon.jsx","WorkoutDetails.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));});

import {saveGymSession,readActiveGym,readGymPlan,activeGymTimer,editCompletedGymField,ACTIVE_GYM_KEY} from "./gymWorkoutModel.js";
test("inline set edits preserve the identity, time, load type and other fields",()=>{
 const record={...exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],id:"done"};
 const rows=editCompletedGymField([record],"done","kg","6.25",30);
 assert.deepEqual(rows,[{...record,kg:6.25}]);
 assert.deepEqual(editCompletedGymField(rows,"done","reps","15",8),[{...record,kg:6.25,reps:15}]);
 assert.throws(()=>editCompletedGymField(rows,"done","reps","1.5",8));
 assert.throws(()=>editCompletedGymField(rows,"done","kg","",6.25));
 assert.throws(()=>editCompletedGymField(rows,"done","kg","10",30));
});
test("gym draft and reopen context survive fresh reads and timer uses saved timestamps",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const plan={startedAt:+now-180000,finishedAt:0,exercises:[{name:"Row",restSeconds:120,sets:[{id:"done"}]}]};
 const record={...exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],id:"done",createdAt:now.toISOString()};
 saveGymSession(w,event,plan,storage);
 assert.equal(readActiveGym(storage).workout.id,w.id);assert.deepEqual(readGymPlan(w,storage),plan);
 assert.equal(activeGymTimer(plan,[record],+now+22000).remaining,98);
 assert.equal(activeGymTimer(plan,[record],+now+150000).elapsed,150);
 assert.equal(activeGymTimer({...plan,skippedRestId:"done"},[record],+now+22000).remaining,0);
 saveGymSession(w,event,{...plan,finishedAt:+now+150000},storage);
 assert.equal(storage.getItem(ACTIVE_GYM_KEY),null);assert.equal(readGymPlan(w,storage).finishedAt,+now+150000);
});
test("gym inline fields and global minimise control are present",()=>{
 const src=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),details=readFileSync(new URL("WorkoutDetails.jsx",import.meta.url),"utf8"),dock=readFileSync(new URL("ActiveGymDock.jsx",import.meta.url),"utf8");
 assert.match(src,/<CompletedCell record=\{s.actual\} field="kg"/);
 assert.match(src,/<CompletedCell record=\{s.actual\} field=\{validHoldSeconds\(s.actual.holdSeconds\)\?"holdSeconds":"reps"\}/);
 assert.doesNotMatch(src,/Edit completed set/);
 assert.match(src,/aria-label="Minimise gym workout" onClick=\{\(\)=>\{setEndConfirm\(false\);onClose\(\)\}\}/);assert.match(src,/createPortal\(headerControls,headerTarget\)/);assert.match(details,/gymHeaderTarget=\{kind==="strength"\?gymHeaderTarget:undefined\}/);assert.match(details,/onGymClose=\{kind==="strength"\?onClose:undefined\}/);assert.match(dock,/Resume gym workout/);
 assert.doesNotThrow(()=>transformSync(dock,{loader:"jsx"}));
});

import {MUSCLE_EXERCISES,MUSCLE_GROUPS,MUSCLE_COLOURS,muscleProfile,muscleTraining,volumeBand,roleWeight} from "./muscleTrainingModel.js";
import {GYM_LIBRARY} from "./gymWorkoutModel.js";
test("expanded gym catalogue maps all built-in exercise names and preserves qualitative roles",()=>{
 assert.ok(MUSCLE_EXERCISES.length>=292);
 assert.ok(GYM_LIBRARY.length>=226);
 assert.ok(GYM_LIBRARY.every(e=>muscleProfile(e.name)));
 assert.equal(new Set(MUSCLE_EXERCISES.map(e=>e.name.toLowerCase())).size,MUSCLE_EXERCISES.length);
 const p=muscleProfile("RDL");assert.equal(p.roles.hamstrings,5);assert.equal(p.detail.bfLong,5);assert.equal(p.detail.bfShort,undefined);
 assert.equal(muscleProfile("Seated Leg Curl").detail.bfShort,5);
 assert.equal(muscleProfile("Seated Calf Raise").detail.soleus,5);
 assert.equal(muscleProfile("unrecognised personal movement"),null);
 assert.equal(MUSCLE_COLOURS.length,6);
 const groups=new Map(MUSCLE_GROUPS.map(([id,,heads])=>[id,heads]));
 for(const e of MUSCLE_EXERCISES){assert.ok(Object.keys(e.roles).length);for(const [id,v] of Object.entries(e.roles)){assert.ok(groups.has(id));assert.ok(v>=1&&v<=5)}}
});
test("weekly muscle exposure counts completed unique sets, not reps or heads, excludes future and unknown records",()=>{
 const set={id:"a",name:"Deadlift (Barbell)",type:"strength",reps:5,day:"2026-12-20",createdAt:"2026-12-20T10:00:00Z"};
 const rows=[set,set,{...set,id:"b",reps:15},{...set,id:"c",name:"Custom exercise"},{...set,id:"d",day:"2026-12-01"},{...set,id:"e",createdAt:"2026-12-21T10:00:00Z"},{...set,id:"f",type:"climb"},{...set,id:"g",reps:0}];
 const result=muscleTraining(rows,{from:"2026-12-14",to:"2026-12-20",now:Date.parse("2026-12-20T15:00:00Z")});
 assert.equal(result.total,3);assert.equal(result.mapped,2);assert.equal(result.groups.hamstrings.sets,2);assert.equal(result.heads.bfLong,2);assert.equal(result.heads.bfShort,undefined);
 assert.equal(result.groups.forearms.sets,1);assert.deepEqual(result.unknown,[{name:"Custom exercise",sets:1}]);assert.equal(result.patterns["Hip hinge"],2);
 assert.equal(volumeBand(0),0);assert.equal(volumeBand(1),1);assert.equal(volumeBand(2.5),2);assert.equal(volumeBand(5),3);assert.equal(volumeBand(7.5),4);assert.equal(volumeBand(10),5);
 assert.equal(roleWeight(1),.25);assert.equal(roleWeight(3),.5);assert.equal(roleWeight(4),1);
});
test("muscle group maps are expandable in exercise logging and exercise overview",()=>{
 for(const name of ["MuscleTraining.jsx","GymWorkout.jsx","ExerciseOverview.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));
 assert.match(readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),/<ExerciseMuscleDetail name=\{e.name\}/);
 assert.match(readFileSync(new URL("ExerciseOverview.jsx",import.meta.url),"utf8"),/<MuscleTraining rows=\{data.logs\}/);
});

import {MUSCLE_LAYERS} from "./muscleAnatomyLayers.js";
import {STRENGTH_GOALS,normalizeStrengthGoal,saveStrengthGoal,readStrengthGoal,strengthGoalProgress} from "./strengthGoalModel.js";
test("superficial and deep vector projections use known muscle IDs",()=>{
 const ids=new Set(MUSCLE_GROUPS.flatMap(g=>g[2].map(h=>h[0])));
 for(const side of ["front","back"])for(const layer of ["outer","deep"]){assert.ok(MUSCLE_LAYERS[side][layer].length>=10);for(const [id,path] of MUSCLE_LAYERS[side][layer]){assert.ok(ids.has(id));assert.ok(path.startsWith("M"));}}
 assert.ok(MUSCLE_LAYERS.back.deep.some(x=>x[0]==="bfShort"));assert.ok(MUSCLE_LAYERS.front.deep.some(x=>x[0]==="vastInt"));
});
test("strength goal progress uses observed target-lift loads, never accessory or assisted records",()=>{
 const base={type:"strength",name:"Deadlift (Barbell)",reps:5,kg:140,loadType:"external",day:"2026-12-20",createdAt:"2026-12-20T12:00:00Z"};
 const rows=[{...base,id:"a"},{...base,id:"b",name:"Romanian Deadlift",kg:240},{...base,id:"c",reps:1,kg:150},{...base,id:"d",kg:210,loadType:"assisted"},{...base,id:"e",kg:250,day:"2026-12-23",createdAt:"2026-12-23T12:00:00Z"}];
 const goal={lift:"deadlift",kg:200,deadline:"2027-12-31",targets:{hamstrings:8}};
 const p=strengthGoalProgress(rows,goal,{from:"2026-12-14",to:"2026-12-20",now:Date.parse("2026-12-20T14:00:00Z")});
 assert.equal(p.bestLoad.kg,150);assert.equal(p.bestSingle.kg,150);assert.equal(p.exactSets,2);assert.equal(p.achieved,false);assert.equal(p.groups.find(g=>g.id==="hamstrings").target,8);
 assert.equal(strengthGoalProgress([] ,goal,{from:"2026-12-14",to:"2026-12-20"}).bestLoad,null);
 assert.equal(normalizeStrengthGoal({...goal,deadline:"2027-02-30"}),null);
 assert.equal(normalizeStrengthGoal({...goal,kg:-1}),null);
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};saveStrengthGoal(goal,storage);assert.deepEqual(readStrengthGoal(storage),goal);
 for(const template of Object.values(STRENGTH_GOALS))for(const name of [...template.names,...template.groups.flatMap(g=>g[2])])assert.ok(muscleProfile(name),name);
});
test("strength goal and depth components parse",()=>{
 for(const name of ["StrengthGoals.jsx","MuscleTraining.jsx","ExerciseOverview.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));
});

import {validateSetEffort,replaceSetEffort,effortBand,includeTrainingSet} from "./setEffortModel.js";
import {editGymSetEffort,makeCompletedGymSet as completeRatedSet} from "./gymWorkoutModel.js";
test("optional effort classifications validate and preserve other completed set fields",()=>{
 const record={...exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],id:"effort-set"};
 assert.equal(effortBand(record),"unknown");
 const warm=editGymSetEffort([record],record.id,"setType","warmup",record)[0];
 assert.deepEqual(warm,{...record,setType:"warmup"});
 const rated=editGymSetEffort([warm],record.id,"rir","0",warm)[0];
 assert.equal(rated.rir,0);assert.equal(rated.kg,record.kg);assert.equal(rated.createdAt,record.createdAt);
 const rpe=editGymSetEffort([rated],record.id,"rpe","8",rated)[0];assert.equal(rpe.rir,undefined);assert.equal(rpe.rpe,8);
 assert.throws(()=>editGymSetEffort([rpe],record.id,"rir","2",warm));
 assert.deepEqual(replaceSetEffort(rpe,"rpe",""),warm);
 assert.throws(()=>validateSetEffort({...record,rir:6}));assert.throws(()=>validateSetEffort({...record,rpe:0}));assert.throws(()=>validateSetEffort({...record,setType:"bad"}));
 const planned=completeRatedSet(w,event,{name:"Row"},{id:"planned-warmup",loadType:"external",kg:"20",reps:"5",setType:"warmup"},now);assert.equal(planned.setType,"warmup");assert.equal(planned.rir,undefined);
 assert.deepEqual(mergeQueuedExerciseRows([rpe],[record]).rows,[rpe]);
 const historical={...rpe,name:"Cable Fly",id:"older",startMs:w.startMs-3600000};
 const templates=exerciseControlsConfig(w,event,draft,[historical],2.5,now).templates;
 assert.equal(templates[1].setType,undefined);assert.equal(templates[1].rpe,undefined);
});
test("muscle effort views exclude marked practice and never invent old ratings",()=>{
 const base={type:"strength",name:"Deadlift (Barbell)",reps:5,day:"2026-12-20",createdAt:"2026-12-20T12:00:00Z"};
 const rows=[{...base,id:"a",setType:"warmup",rir:0},{...base,id:"b",setType:"technique",rpe:8},{...base,id:"c",setType:"working",rir:2},{...base,id:"d",setType:"working",rir:5},{...base,id:"e"},{...base,id:"f",rpe:7,setType:"test"}];
 const range={from:"2026-12-14",to:"2026-12-20",now:Date.parse("2026-12-20T15:00:00Z")};
 const all=muscleTraining(rows,range),work=muscleTraining(rows,{...range,mode:"working"}),hard=muscleTraining(rows,{...range,mode:"demanding"});
 assert.equal(all.total,6);assert.equal(work.total,4);assert.equal(hard.total,2);
 assert.equal(hard.recorded,6);assert.equal(hard.warmup,1);assert.equal(hard.technique,1);assert.equal(hard.unclassified,1);assert.equal(hard.rated,3);assert.equal(hard.demanding,2);assert.equal(hard.lighter,1);
 assert.equal(work.groups.glutes.sets,4);assert.equal(hard.groups.glutes.sets,2);
 assert.equal(includeTrainingSet(rows[4],"demanding"),false);assert.equal(includeTrainingSet(rows[0],"working"),false);
});
test("set effort controls and muscle filters compile",()=>{
 for(const name of ["GymWorkout.jsx","MuscleTraining.jsx","StrengthGoals.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));
 assert.match(readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),/Perceived effort/);
 assert.match(readFileSync(new URL("MuscleTraining.jsx",import.meta.url),"utf8"),/Demanding/);
});

import {EFFORT_LEVELS,perceivedEffort,nextEffort} from "./setEffortModel.js";
import {estimatedMax,progressionSeries} from "./strengthProgressionModel.js";
test("effort dot cycles through four colours and returns to unrated, preserving warmup",()=>{
 let row={setType:"warmup",rir:3};assert.equal(perceivedEffort(row),"standard");assert.equal(nextEffort(row),"hard");
 row=replaceSetEffort(row,"effort","hard");assert.equal(row.rir,undefined);assert.equal(row.setType,"warmup");
 row={};for(const [id] of EFFORT_LEVELS){row=replaceSetEffort(row,"effort",nextEffort(row));assert.equal(perceivedEffort(row),id)}
 row=replaceSetEffort(row,"effort",nextEffort(row));assert.equal(perceivedEffort(row),"");assert.equal(effortBand(row),"unknown");
 assert.equal(effortBand({effort:"hard"}),"demanding");assert.throws(()=>validateSetEffort({effort:"invalid"}));
 const record={...exerciseControlsConfig(w,event,draft,[],2.5,now).templates[0],id:"dot"};
 const changed=editGymSetEffort([record],record.id,"effort","easy",record)[0];assert.equal(changed.effort,"easy");assert.equal(changed.kg,record.kg);
 assert.deepEqual(mergeQueuedExerciseRows([changed],[record]).rows,[changed]);
});
test("estimated maximum is only based on eligible near-limit sets, not guessed reserve",()=>{
 const base={type:"strength",name:"Deadlift (Barbell)",kg:120,reps:5,loadType:"external",effort:"max"};
 assert.equal(estimatedMax(base),140);assert.equal(estimatedMax({...base,reps:1}),120);
 assert.equal(estimatedMax({...base,effort:"hard"}),null);assert.equal(estimatedMax({...base,effort:undefined,rir:2}),148);
 for(const patch of [{reps:11},{setType:"warmup"},{loadType:"assisted"},{loadType:"bodyweight"},{effort:undefined}])assert.equal(estimatedMax({...base,...patch}),null);
});
test("progression uses comparable rep counts, actual dates, unique rows and exact lift identity",()=>{
 const base={type:"strength",name:"Deadlift (Barbell)",kg:100,reps:5,loadType:"external",day:"2026-12-20",createdAt:"2026-12-20T12:00:00Z",id:"a",effort:"max"};
 const rows=[base,base,{...base,id:"b",kg:110},{...base,id:"c",kg:200,name:"Romanian Deadlift"},{...base,id:"d",kg:180,reps:2},{...base,id:"e",kg:200,setType:"warmup"},{...base,id:"f",kg:120,day:"2026-12-22",createdAt:"2026-12-22T12:00:00Z"},{...base,id:"g",kg:300,day:"2026-12-23",createdAt:"2026-12-23T12:00:00Z"}];
 const opts={name:"Deadlift (Barbell)",reps:5,to:"2026-12-22",now:Date.parse("2026-12-22T14:00:00Z")};
 const p=progressionSeries(rows,opts);assert.deepEqual(p.points.map(x=>x.value),[110,120]);assert.equal(p.sets,4);assert.equal(p.weeks,2);
 assert.equal(progressionSeries(rows,{...opts,mode:"estimate"}).points.length,2);
 const assist=[{...base,id:"x",loadType:"assisted",kg:20},{...base,id:"y",loadType:"assisted",kg:15}];assert.equal(progressionSeries(assist,{...opts,loadType:"assisted"}).points[0].value,15);
 assert.doesNotThrow(()=>transformSync(readFileSync(new URL("StrengthProgression.jsx",import.meta.url),"utf8"),{loader:"jsx"}));
});

import {makeRatedGymSet} from "./gymWorkoutModel.js";
test("effort completion writes the initial rating once and later taps preserve set identity",()=>{
 const set={id:"rated-completion",loadType:"external",kg:"30",reps:"8",setType:"warmup"};
 const record=makeRatedGymSet(w,event,{name:"Row"},set,now);
 assert.equal(record.effort,"easy");assert.equal(record.id,set.id);assert.equal(record.setType,"warmup");
 const next=editGymSetEffort([record],record.id,"effort",nextEffort(record),record);
 assert.equal(next.length,1);assert.equal(next[0].effort,"standard");assert.equal(next[0].createdAt,record.createdAt);
 const cleared=editGymSetEffort(next,record.id,"effort","",next[0]);
 assert.equal(cleared.length,1);assert.equal(cleared[0].effort,undefined);
 const src=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8");
 assert.match(src,/<EffortDot pending/);assert.match(src,/Effort colour key/);
 assert.doesNotMatch(src,/aria-label="Complete set"/);
 assert.doesNotThrow(()=>transformSync(src,{loader:"jsx"}));
});

import {nextSetReview,goalTrainingReview} from "./trainingGuidanceModel.js";
test("progression review requires repeated comparable green ratings and never treats default easy as proof",()=>{
 const base={type:"strength",name:"Deadlift (Barbell)",loadType:"external",kg:100,reps:8,repMin:6,repMax:8,effort:"standard",id:"a",day:"2026-12-20",startMs:Date.parse("2026-12-20T10:00:00Z"),createdAt:"2026-12-20T11:00:00Z"};
 const other={...base,id:"b",day:"2026-12-18",startMs:Date.parse("2026-12-18T10:00:00Z"),createdAt:"2026-12-18T11:00:00Z"};
 const opt={name:base.name,day:"2026-12-22",now:Date.parse("2026-12-22T12:00:00Z")};
 assert.equal(nextSetReview([base,other],opt).kind,"consider");
 assert.equal(nextSetReview([base,{...other,effort:"easy"}],opt).kind,"review");
 assert.equal(nextSetReview([{...base,effort:"hard"},other],opt).kind,"hold");
 assert.equal(nextSetReview([{...base,reps:7}],opt).kind,"review");
 assert.equal(nextSetReview([{...base,reps:7},{...other,reps:7}],opt).kind,"reps");
 assert.equal(nextSetReview([{...base,reps:7},other],opt).kind,"hold");
 assert.equal(nextSetReview([base,{...base,id:"extra"},other],opt).kind,"review");
 assert.equal(nextSetReview([base,{...other,startMs:base.startMs-3600000,day:base.day}],opt).kind,"review");
 assert.equal(nextSetReview([{...base,loadType:"assisted"},{...other,loadType:"assisted"}],{...opt,loadType:"assisted"}).kind,"consider");
 assert.equal(nextSetReview([{...base,loadType:"bodyweight",kg:null},{...other,loadType:"bodyweight",kg:null}],{...opt,loadType:"bodyweight"}).kind,"consider");
 assert.equal(nextSetReview([{...base,repMin:undefined}],opt).kind,"range");
 assert.equal(nextSetReview([base,base],opt).kind,"review");
 assert.equal(nextSetReview([base,other],{...opt,before:other.startMs}).kind,"new");
 assert.equal(nextSetReview([base,other],{...opt,day:"2027-02-01",now:Date.parse("2027-02-01T12:00:00Z")}).kind,"stale");
});
test("goal coverage ranking uses personal gaps and reports recent exposure, not weakness",()=>{
 const row={type:"strength",name:"Romanian Deadlift",loadType:"external",kg:60,reps:8,id:"a",day:"2026-12-21",startMs:Date.parse("2026-12-21T10:00:00Z"),createdAt:"2026-12-21T11:00:00Z"};
 const opt={day:"2026-12-22",now:Date.parse("2026-12-22T12:00:00Z")};
 const goal={lift:"deadlift",kg:200,deadline:"2027-12-31",targets:{hamstrings:5,forearms:5}};
 const r=goalTrainingReview([row],goal,opt);assert.equal(r.groups.find(g=>g.id==="hamstrings").recentSets,1);assert.equal(r.priorities.length,2);assert.equal(r.lastLift,null);
 assert.equal(goalTrainingReview([row],{...goal,targets:{}},opt).priorities.length,0);
 assert.ok(r.missing.some(g=>g.id==="quads"));
 assert.equal(goalTrainingReview([],goal,opt).progress.weekly.mapped,0);
 for(const n of ["TrainingGuidance.jsx","GymWorkout.jsx","StrengthGoals.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(n,import.meta.url),"utf8"),{loader:"jsx"}));
});

import {RECOVERY_KEY,readRecoveryCheckins,setSoreness,muscleRecovery,recoverySleep} from "./trainingRecoveryModel.js";
test("recovery observations distinguish no soreness, unrated and pain",()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 setSoreness("2026-12-22","hamstrings","none",storage);setSoreness("2026-12-22","back","pain",storage);
 assert.equal(readRecoveryCheckins(storage)["2026-12-22"].hamstrings,"none");
 assert.throws(()=>setSoreness("2026-02-30","back","none",storage));
 assert.throws(()=>setSoreness("2026-12-22","unknown","none",storage));
 const emptySleep=recoverySleep("2026-12-22",{},storage);assert.equal(emptySleep.minutes,null);assert.equal(emptySleep.readiness,null);
 const measured=recoverySleep("2026-12-22",{"2026-12-22":{sleep:{minutes:370}}},storage);assert.equal(measured.minutes,370);assert.equal(measured.readiness,null);
 const end=Date.parse("2026-12-22T12:00:00Z"),base={id:"recent",type:"strength",name:"Deadlift (Barbell)",reps:5,effort:"hard",day:"2026-12-21",startMs:end-36*3600000,createdAt:new Date(end-35*3600000).toISOString()};
 const older={...base,id:"older",day:"2026-12-19",startMs:end-72*3600000,createdAt:new Date(end-71*3600000).toISOString()};
 const result=muscleRecovery([base,base,older,{...base,id:"warmup",setType:"warmup"},{...base,id:"future",startMs:end+1000}],{day:"2026-12-22",now:end,checkins:readRecoveryCheckins(storage),sleep:measured});
 assert.equal(result.recorded,1);assert.equal(result.mapped,1);
 const ham=result.groups.find(g=>g.id==="hamstrings");assert.equal(ham.hard48,1);assert.equal(ham.all24,0);assert.equal(ham.hoursSince,36);assert.equal(ham.status,"review");
 assert.equal(result.groups.find(g=>g.id==="back").status,"pain");assert.equal(result.groups.find(g=>g.id==="chest").status,"unknown");assert.equal(result.wholeBody.length,1);
 setSoreness("2026-12-22","back","",storage);assert.equal(readRecoveryCheckins(storage)["2026-12-22"].back,undefined);
 assert.doesNotThrow(()=>transformSync(readFileSync(new URL("TrainingRecovery.jsx",import.meta.url),"utf8"),{loader:"jsx"}));
});

import {workoutOptions} from "./workoutPlannerModel.js";
test("workout planner selects distinct relevant exercises and honours equipment, existing exercises and recovery cautions",()=>{
 const day="2026-12-22",now=Date.parse(day+"T12:00:00Z"),goal={lift:"deadlift",kg:200,deadline:"",targets:{hamstrings:8}};
 const opt={day,now,goal,focus:"goal",limit:5,recovery:{groups:[],wholeBody:[],hasSleep:true,hasReadiness:true}};
 const p=workoutOptions([],opt);assert.ok(p.options.length>0&&p.options.length<=5);assert.ok(p.options.some(e=>e.name==="Deadlift (Barbell)"||e.name==="Conventional Deadlift"));
 assert.equal(new Set(p.options.map(e=>e.name)).size,p.options.length);
 const filtered=workoutOptions([],{...opt,equipment:["Dumbbell"],existing:["Dumbbell Romanian Deadlift"]});
 assert.ok(filtered.options.length>0);assert.ok(filtered.options.every(e=>e.equipment==="Dumbbell"&&e.name!=="Dumbbell Romanian Deadlift"));
 const sore=workoutOptions([],{...opt,recovery:{groups:[{id:"hamstrings",status:"pain",hard48:0}],wholeBody:[]}});
 assert.ok(sore.deferredCount>0);assert.ok(sore.options.every(e=>!muscleProfile(e.name).roles.hamstrings));
 const whole=workoutOptions([],{...opt,recovery:{groups:[],wholeBody:["Short sleep"]}});
 assert.equal(whole.options.length,0);assert.ok(whole.review.length>0);
 const recent=workoutOptions([],{...opt,recovery:{groups:[{id:"hamstrings",status:"review",hard48:3}],wholeBody:[]}});
 assert.ok(recent.options.every(e=>!muscleProfile(e.name).roles.hamstrings));assert.ok(recent.review.length>0);
 assert.equal(workoutOptions([],{...opt,goal:null}).focus,"balanced");
 const row={id:"previous",type:"strength",name:"Romanian Deadlift",reps:8,kg:90,loadType:"external",day:"2026-12-20",createdAt:"2026-12-20T12:00:00Z"};
 const known=workoutOptions([row],{...opt,limit:12});assert.ok(known.options.some(e=>e.name==="Romanian Deadlift"&&e.previous?.kg===90));
 for(const name of ["WorkoutPlanner.jsx","ExerciseOverview.jsx","GymWorkout.jsx"])assert.doesNotThrow(()=>transformSync(readFileSync(new URL(name,import.meta.url),"utf8"),{loader:"jsx"}));
});

test("rest timer counts from the last logged set and marks the inclusive 15-second target window",()=>{
 const plan={startedAt:+now-60000,exercises:[{name:"Row",restSeconds:120}]};
 const record={name:"Row",id:"rest-test",createdAt:now.toISOString()};
 for(const [seconds,phase] of [[0,"neutral"],[104,"neutral"],[105,"near"],[120,"near"],[135,"near"],[136,"over"],[240,"over"]]){
  const timer=activeGymTimer(plan,[record],+now+seconds*1000);
  assert.equal(timer.elapsed,seconds);assert.equal(timer.restPhase,phase);assert.equal(timer.target,120);
 }
 assert.equal(activeGymTimer(plan,[],+now).restPhase,"neutral");
 assert.equal(activeGymTimer({...plan,exercises:[{name:"Row",restSeconds:0}]},[record],+now+200000).restPhase,"neutral");
 assert.equal(activeGymTimer({...plan,skippedRestId:record.id},[record],+now+10000).remaining,0);
});
test("workout header puts bare start time before green session duration and elapsed chair timer; library controls stay outside list",()=>{
 const src=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("GymWorkout.css",import.meta.url),"utf8"),details=readFileSync(new URL("WorkoutDetails.jsx",import.meta.url),"utf8");
 assert.ok(src.includes("<strong>Workout</strong>")&&!details.includes("Calendar start"));
 const row=src.slice(src.indexOf('className="ft-gym-time-row"'),src.indexOf('{active&&endConfirm&&<div className="ft-gym-end-warning"'));
 assert.ok(row.indexOf('className="ft-gym-start-time"')<row.indexOf('className="ft-gym-clock"')&&row.indexOf('className="ft-gym-clock"')<row.indexOf('ft-gym-header-timer'));
 assert.ok(row.includes('fmt(timer.elapsed)')&&row.includes('timer.restPhase')&&row.includes('M6 12V4'));
 const controls=src.indexOf('className="ft-gym-library-controls"'),search=src.indexOf('aria-label="Search exercises"'),list=src.indexOf('className="ft-gym-library-list"');
 assert.ok(controls<search&&search<list);
 assert.ok(css.includes(".ft-gym-scroll:has(.ft-gym-workout.is-library)")&&css.includes("max-height:none;overflow-y:auto"));
 assert.doesNotThrow(()=>transformSync(src,{loader:"jsx"}));
});

test("gym header isolates the title, timers and confirmation; completed workouts close directly",()=>{
 const gym=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),details=readFileSync(new URL("WorkoutDetails.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("GymWorkout.css",import.meta.url),"utf8");
 assert.ok(details.includes('<header className="ft-gym-pinned-header" ref={setGymHeaderTarget}/>'));
 const header=gym.slice(gym.indexOf("const headerControls="),gym.indexOf("const addBar="));
 const title=header.indexOf('className="ft-gym-title-row"'),buttons=header.indexOf('className="ft-gym-window-actions"'),timer=header.indexOf('className="ft-gym-time-row"'),warning=header.indexOf('className="ft-gym-end-warning"');
 assert.ok(title>=0&&title<buttons&&buttons<timer&&timer<warning);
 assert.ok(header.includes('className="ft-gym-header-layout"'));
 assert.ok(header.includes('{active&&endConfirm&&')&&header.includes('aria-label="Close workout" disabled={busy} onClick={onClose}'));
 assert.ok(gym.includes('const active=!plan.finishedAt&&'));
 assert.ok(!css.includes(".ft-gym-dialog>.ft-daily-actions-head>.ft-gym-header-controls{display:contents}"));
 assert.doesNotThrow(()=>transformSync(gym,{loader:"jsx"}));
 assert.doesNotThrow(()=>transformSync(details,{loader:"jsx"}));
});

import {gymCellReplacement} from "./gymWorkoutModel.js";
test("gym cell edit keeps suggested values when left blank and accepts valid replacements",()=>{assert.equal(gymCellReplacement("kg",""),null);assert.equal(gymCellReplacement("reps"," "),null);assert.equal(gymCellReplacement("kg","0"),"0");assert.equal(gymCellReplacement("kg","42.5"),"42.5");assert.equal(gymCellReplacement("reps","12"),"12");assert.equal(gymCellReplacement("reps","0"),null);assert.equal(gymCellReplacement("reps","2.5"),null);assert.equal(gymCellReplacement("kg","-1"),null);const gym=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8");assert.match(gym,/value=\{editing\?draft:value\?\?""\}/);assert.match(gym,/setDraft\(""\);setEditing\(true\)/);assert.match(gym,/onComplete=\{\(\)=>complete\(e,s\)\}/);assert.doesNotThrow(()=>transformSync(gym,{loader:"jsx"}));});
test("notification opens the current workout in main activity, widget picker stays explicit",()=>{const native=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControls.java",import.meta.url),"utf8"),plugin=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/ExerciseControlsPlugin.java",import.meta.url),"utf8"),dock=readFileSync(new URL("ActiveGymDock.jsx",import.meta.url),"utf8");assert.match(native,/setContentIntent\(gym\?resumeWorkout\(c,s\):open\(c\)\)/);assert.match(native,/widget\?picker\(c,s\):resumeWorkout\(c,s\)/);assert.match(plugin,/token.equals\(s.optString\("token"\)\)/);assert.match(dock,/dataset.gymWorkoutId===session.workout.id/);assert.match(dock,/if\(!sameDialog\)setOpen\(true\)/);assert.doesNotThrow(()=>transformSync(dock,{loader:"jsx"}));});

test("technique choices are staged locally until closing and reviewed fields persist only on confirmation",()=>{const tech=readFileSync(new URL("PulldownTechnique.jsx",import.meta.url),"utf8"),gym=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8");assert.match(tech,/draft:changeVariant\(name,x.draft,x.id,value\)/);assert.match(tech,/if\(!cancel\)accept\(next,id\)/);assert.match(gym,/reviewedTechnique:/);assert.ok(gym.includes('viewMode="list"'));assert.ok(gym.includes('viewMode="figure"'));assert.doesNotThrow(()=>transformSync(tech,{loader:"jsx"}));});

test("exercise anatomy lives after the exercise list and the session map uses current completed sets",()=>{
 const gym=readFileSync(new URL("GymWorkout.jsx",import.meta.url),"utf8"),demand=readFileSync(new URL("SessionDemand.jsx",import.meta.url),"utf8");
 const shared=gym.indexOf('<section className="ft-gym-shared-anatomy"'),cards=gym.indexOf('{exercises.map(e=>{'),list=gym.indexOf('viewMode="list"'),figure=gym.indexOf('viewMode="figure"'),session=gym.indexOf('<SessionDemand rows={current}');
 assert.ok(cards>=0&&list>cards&&shared>list&&figure>shared&&session>figure);
 assert.match(gym,/const figureExercise=exercises.find\(e=>e.name===figureOpen\)/);
 assert.match(demand,/sessionMuscleHeadDemand\(rows\)/);
 assert.match(demand,/sessionMuscleDemand\(rows\)/);
 assert.doesNotThrow(()=>transformSync(gym,{loader:"jsx"}));
 assert.doesNotThrow(()=>transformSync(demand,{loader:"jsx"}));
});
