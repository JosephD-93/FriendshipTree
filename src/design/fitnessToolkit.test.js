import test from "node:test";import assert from "node:assert/strict";
import {buildFitnessWeek,defaultFitnessGoal,comparableGoalProgress,stageHistory,PROGRESSION_PATHS} from "./fitnessPlanModel.js";
import {exerciseAlternatives,saveVenueEquipment,readVenueEquipment} from "./venueEquipmentModel.js";
import {muscleProfile} from "./muscleTrainingModel.js";
const goal=(id,type,priority=3)=>({...defaultFitnessGoal(id),type,priority,frequency:2});
const plan={goals:[goal("a","strength",5),goal("b","endurance",1)],days:[0,2,4],minutes:45,experience:"regular",equipment:[]};
test("weekly allocation respects availability and priorities; score is coverage only",()=>{const r=buildFitnessWeek(plan);assert.equal(r.sessions.length,3);assert.equal(r.scores[0].assigned,2);assert.equal(r.scores[0].score,5);assert.equal(r.scores[1].assigned,1);assert.ok(r.tradeoffs.length);assert.ok(r.sessions.every(s=>s.exercises.every(e=>muscleProfile(e.name))));assert.equal(buildFitnessWeek({...plan,days:[]}),null)});
test("goal progress does not equate repetitions with hold seconds or compare different loads",()=>{const common={type:"strength",name:"Dead Hang",day:"2026-12-30",createdAt:"2026-12-30T10:00:00Z",loadType:"bodyweight"};const g={exercise:"Dead Hang",metric:"seconds",target:30,baseline:null,load:null};assert.equal(comparableGoalProgress([{...common,reps:100},{...common,holdSeconds:20},{...common,loadType:"external",kg:5,holdSeconds:60}],g).current,20);for(const p of PROGRESSION_PATHS)assert.ok(p.steps.every(n=>muscleProfile(n)),p.id)});
test("venue alternatives are same pattern, exclude current and unavailable and persist by venue",()=>{const data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};const venue={id:"gym1",name:"Gym"};saveVenueEquipment(venue,{types:["Dumbbell"],excluded:["One-arm Dumbbell Row"]},store);assert.deepEqual(readVenueEquipment(venue,store),{types:["Dumbbell"],excluded:["One-arm Dumbbell Row"]});assert.equal(readVenueEquipment({...venue,estimated:true},store),null);const a=exerciseAlternatives("Seated Cable Row",{equipment:["Dumbbell"],excluded:["One-arm Dumbbell Row"]});assert.ok(a.length);assert.ok(a.every(e=>e.pattern==="Horizontal pull"&&e.equipment==="Dumbbell"&&e.name!=="One-arm Dumbbell Row"))});

import {intervalPhases,intervalState,timerNotifications} from "./workoutIntervalModel.js";
import {sessionMuscleDemand} from "./sessionDemandModel.js";
test("Tabata uses eight work and rest rounds; clock is deadline based",()=>{const phases=intervalPhases({mode:"tabata",work:20,rest:10,roundRest:0,rounds:8});assert.equal(phases.length,16);assert.equal(phases.at(-1).end,240);const run={startMs:10000,phases};assert.equal(intervalState(run,9000).label,"Get ready");assert.equal(intervalState(run,30000).kind,"rest");assert.equal(intervalState(run,40000).round,2);assert.equal(intervalState(run,250000).done,true);assert.equal(timerNotifications(run,10).at(-1).schedule.at.getTime(),250000)});
test("superset and circuit distinguish station rests from round rests and never invent sets",()=>{const r=intervalPhases({mode:"superset",stations:"Press-up\nRow",work:30,rest:0,roundRest:90,rounds:2});assert.deepEqual(r.map(x=>x.label),["Press-up","Row","Rest","Press-up","Row"]);assert.equal(r.at(-1).end,210);assert.throws(()=>intervalPhases({mode:"superset",stations:"Only one",work:30,rest:0,roundRest:90,rounds:2}));});
test("session demand separates hold seconds from weighted reps and ignores duplicates",()=>{const r={id:"s",type:"strength",name:"Bent-over Row (Barbell)",reps:8,effort:"hard"},h={id:"h",type:"strength",name:"Front Lever",holdSeconds:30,effort:"hard"};const d=sessionMuscleDemand([r,r,h]);const back=d.find(g=>g.id==="back");assert.equal(back.sets,1);assert.equal(back.seconds,30);assert.ok(back.level>0);assert.ok(d.find(g=>g.id==="hamstrings").sets<back.sets);assert.equal(sessionMuscleDemand([]).every(g=>g.level===0),true)});

import {arrangeFitnessSessions,goalProgressionReview,plannedMuscleVolume,PLAN_EVIDENCE} from "./fitnessPlanModel.js";
test("evidence links and allocation rationale remain local; ordering preserves available days and goal counts",()=>{
 const p=buildFitnessWeek({...plan,days:[0,1,2]});assert.deepEqual(p.sessions.map(s=>s.day),[0,1,2]);assert.equal(p.sessions.filter(s=>s.goalId==="a").length,2);assert.ok(p.volume.length);assert.ok(PLAN_EVIDENCE.every(r=>r[3].startsWith("https://pubmed.ncbi.nlm.nih.gov/")));
});
test("adjacent power and endurance order can improve without changing availability",()=>{
 const sessions=[{day:0,goalId:"a",exercises:[]},{day:1,goalId:"b",exercises:[{name:"Jump Squat",sets:2}]}];
 const result=arrangeFitnessSessions(sessions,[{id:"a",type:"endurance"},{id:"b",type:"power"}]);assert.equal(result[0].goalId,"b");assert.deepEqual(result.map(s=>s.day),[0,1]);assert.deepEqual(sessions.map(s=>s.goalId),["a","b"]);
});
test("progression review requires distinct comparable days and does not count repeated ids or differing loads",()=>{
 const g={exercise:"Dead Hang",metric:"seconds",target:30,baseline:null,load:null};const row={id:"1",type:"strength",name:"Dead Hang",day:"2026-12-29",createdAt:"2026-12-29T10:00:00Z",loadType:"bodyweight",holdSeconds:30};
 assert.match(goalProgressionReview([row,row,{...row,id:"2",loadType:"external",kg:5}],g).message,/More comparable/);
 assert.match(goalProgressionReview([row,{...row,id:"2",day:"2026-12-30",createdAt:"2026-12-30T10:00:00Z"}],g).message,/Target reached/);
 assert.equal(plannedMuscleVolume([{exercises:[{name:"Dead Hang",measurement:"time",sets:3}]}]).length,0);
});

import {normalizeFitnessPlan,normalizeMuscleTargets,targetedMuscleExercises,targetExposure} from "./fitnessPlanModel.js";
test("muscle growth goals retain individual heads, equipment and circumference targets",()=>{
 const g={...goal("growth","muscle"),muscleTargets:[{id:"deltSide",mode:"grow",priority:5},{id:"quads",mode:"maintain",priority:1}],sizeTarget:{label:"Upper arm",baseline:32,target:35}};
 const p={...plan,goals:[g],equipment:["Dumbbell"]};const normalized=normalizeFitnessPlan(p);
 assert.equal(normalized.goals[0].sizeTarget.target,35);assert.equal(normalized.goals[0].muscleTargets[0].id,"deltSide");
 const r=buildFitnessWeek(p);assert.ok(r.sessions.length);assert.ok(r.sessions.flatMap(s=>s.exercises).every(e=>muscleProfile(e.name).equipment==="Dumbbell"));
 assert.ok(r.sessions[0].exercises.some(e=>muscleProfile(e.name).detail.deltSide>=4));assert.ok(r.muscleGoals[0].targets[0].sets>0);
 assert.equal(normalizeMuscleTargets([{id:"invalid",mode:"grow",priority:5}]),null);
 assert.equal(normalizeMuscleTargets([g.muscleTargets[0],g.muscleTargets[0]]),null);
 assert.deepEqual(normalizeMuscleTargets(undefined),[]);
});

import {sessionMuscleHeadDemand} from "./sessionDemandModel.js";
test("live session anatomy updates when later completed sets are added and drafts do not contribute",()=>{const a={id:"first",type:"strength",name:"Push-up",reps:10,effort:"hard"},b={id:"second",type:"strength",name:"Seated Cable Row",reps:10,effort:"hard"};assert.equal(sessionMuscleDemand([a]).find(g=>g.id==="back").level,0);assert.ok(sessionMuscleDemand([a,b]).find(g=>g.id==="back").level>0);assert.ok(sessionMuscleHeadDemand([a,b]).find(g=>g.id==="lats").level>0);assert.equal(sessionMuscleHeadDemand([a,{...b,reps:""}]).find(g=>g.id==="lats").level,0);});

import {SKILL_NODES,SKILL_BY_ID,skillAncestors,skillProgress,skillPracticeOptions,skillScope,skillGraphLayout,saveSkillReview} from "./skillProgressionModel.js";
test("skill graph uses unique mapped exercises, acyclic prerequisites and topological layout",()=>{assert.equal(new Set(SKILL_NODES.map(n=>n.id)).size,SKILL_NODES.length);for(const n of SKILL_NODES){assert.ok(n.prerequisites.every(id=>SKILL_BY_ID.has(id)));assert.ok(!skillAncestors(n.id).includes(n.id));if(n.exercise)assert.ok(muscleProfile(n.exercise),n.name);}const nodes=skillScope("pull"),layout=skillGraphLayout(nodes);assert.ok(nodes.some(n=>n.id==="straight-dip"));for(const n of nodes)for(const p of n.prerequisites)assert.ok(layout.positions.get(p).y<layout.positions.get(n.id).y);});
test("skill achievements require two comparable dates or an explicit review, and do not infer easier skills",()=>{const row={type:"strength",name:"Dead Hang",loadType:"bodyweight",holdSeconds:20,day:"2026-12-29",createdAt:"2026-12-29T10:00:00Z"};let p=skillProgress([row,{...row,loadType:"external",day:"2026-12-30"}],{},"2026-12-30");assert.equal(p.get("hang").status,"training");p=skillProgress([row,{...row,day:"2026-12-30",createdAt:"2026-12-30T10:00:00Z"}],{},"2026-12-30");assert.equal(p.get("hang").achieved,true);assert.equal(p.get("pull").achieved,false);assert.ok(skillPracticeOptions("muscle-up",p).some(n=>n.id==="straight-dip"));const store={getItem:()=>null,setItem:()=>{}};assert.equal(saveSkillReview("overhead-mobility","2026-12-30",true,store)["overhead-mobility"].day,"2026-12-30");});
test("tree goal preserves chosen practice and equipment without automatic promotion",()=>{const g={...goal("tree","skill"),skillTarget:"front",skillPractice:"tuck-front"};const p=normalizeFitnessPlan({...plan,goals:[g]});assert.equal(p.goals[0].skillPractice,"tuck-front");assert.equal(buildFitnessWeek(p).sessions[0].exercises[0].name,"Tuck Front Lever");assert.equal(buildFitnessWeek({...p,equipment:["Dumbbell"]}).sessions[0].exercises.length,0);assert.equal(normalizeFitnessPlan({...p,goals:[{...g,skillPractice:"bar-bench"}]}).goals[0].skillPractice,"front");});
test("climbing grades never transfer across systems or count unsuccessful attempts",()=>{const r={type:"climb",system:"V",grade:"V4",outcome:"sent",day:"2026-12-29",createdAt:"2026-12-29T10:00:00Z"};const p=skillProgress([r,{...r,day:"2026-12-30",outcome:"attempted"}],{},"2026-12-30");assert.equal(p.get("climb-v4").qualifyingDays,1);assert.equal(p.get("climb-f6a").best,null);});
