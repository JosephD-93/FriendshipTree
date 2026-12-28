import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {parseMixedImport,planMixedImport,addImportedTasks} from "./mixedImportModel.js";
import {extraObject,readExtraState,addImportedHabits} from "./expandedImportModel.js";
import {normaliseRecord,flightDiscrepancies,planTravelImport} from "./travelTimeModel.js";
import {persistedImportMatches,mayAutoArchive} from "./aiInboxModel.js";
import {flightLocationEvidence} from "./flightLocationEvidence.js";
import {defaultLibrary} from "./foodLibrary.js";
const doc=records=>JSON.stringify({format:"friendshiptree-import",version:2,records});
const day="2026-12-27",shopping={type:"shopping",text:"Oats",amount:"500 g",day},
recipe={type:"recipe",name:"Porridge",servings:2,ingredients:[{name:"Oats",amount:100,unit:"g"},{name:"Water",amount:300,unit:"ml"}]},
nutrition={type:"nutrition",name:"Porridge",at:day+"T08:30+00:00",zone:"Europe/London",mealCategory:"breakfast",nutrition:{protein:10,kcal:250},nutritionSource:"Example package",estimated:false},
workout={type:"workout",name:"Strength routine",exercises:[{name:"Deadlift (Barbell)",loadType:"external",kg:40,reps:8},{name:"Push-up",loadType:"bodyweight",reps:10}]},
habit={type:"habit",name:"Read",listName:"Habits",target:15,unit:"minutes"};
const fake=initial=>({getItem:k=>Object.hasOwn(initial,k)?JSON.stringify(initial[k]):null});
const list={id:"list",name:"Habits",categories:[]};
test("All expanded types survive server normalization, route to native records, and preserve unknown nutrients",()=>{
 const records=parseMixedImport(doc([shopping,recipe,nutrition,workout,habit]));
 assert.deepEqual(parseMixedImport(doc(records)),records);
 const [s,r,n,w,h]=records;
 const tasks=addImportedTasks([],[s]);assert.equal(tasks[0].category,"shopping");assert.equal(tasks[0].text,"Oats · 500 g");assert.equal(tasks[0].done,false);
 assert.deepEqual(extraObject(r).nutrition,{});assert.equal(extraObject(r).recipe.rows[0].amount,100);
 assert.equal(extraObject(n).timestamp,Date.parse(n.at));assert.equal(extraObject(n).nutrition.protein,10);assert.equal(extraObject(n).nutrition.iron,undefined);
 const estimated=parseMixedImport(doc([{...nutrition,estimated:true}]))[0];assert.equal(extraObject(estimated).recipeReference.estimated.protein,1);
 assert.equal(extraObject(w).exercises[1].kg,null);assert.ok(!Object.hasOwn(extraObject(w),"completed"));
 const lists=addImportedHabits([list],[h]);assert.equal(lists[0].categories[0].target,15);assert.equal(lists[0].categories[0].pointsPerServing,0);
 assert.deepEqual(addImportedHabits(lists,[h]),lists);
 assert.equal(planMixedImport([],[],[h],{lists:[]})[0].status,"conflict");
 const state=fake({ft_planner_tasks:tasks,ft_food_library_v1:{...defaultLibrary(),presets:[extraObject(r)]},ft_quick_log_v1:[extraObject(n)],ft_gym_routines_v1:[extraObject(w)],ft_health_lists:lists});
 assert.deepEqual(planMixedImport([],tasks,records,readExtraState(state)).map(x=>x.status),records.map(()=> "duplicate"));
 assert.equal(persistedImportMatches(doc(records),state),true);
 const id="9df0edaa-9792-488c-8200-63cfcca39a23";
 assert.equal(mayAutoArchive({id,approvedId:null,raw:doc(records),storage:state}),false);
 assert.equal(persistedImportMatches(doc(records),fake({ft_planner_tasks:tasks})),false);
});
test("Invalid expanded inputs reject without silently filling missing measurements",()=>{
 for(const r of [{...recipe,ingredients:[{name:"Flour",amount:2,unit:"cups"}]},{...nutrition,nutrition:{iron:-1}},{...nutrition,nutrition:{invented:1}},{...nutrition,estimated:undefined},{...nutrition,at:day+"T08:30+08:00"},{...workout,exercises:[{name:"Bench",loadType:"external",reps:10}]},{...habit,target:0},{...shopping,day:"2026-02-30"}])assert.throws(()=>parseMixedImport(doc([r])));
});
const flight={type:"flight",number:"EX1",origin:"LHR",destination:"CAN",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00",departureZone:"Europe/London",arrivalZone:"Asia/Shanghai"};
test("Sourced flight correction preserves original schedule, metadata and verified observations",()=>{
 const saved=normaliseRecord({...flight,seat:"12A",notes:"Local notes"});
 const update=normaliseRecord({...flight,actualDeparture:"2026-12-26T22:35+00:00",actualSource:"Airline report"});
 const plan=planTravelImport([saved],[update])[0];assert.equal(plan.status,"update");assert.equal(plan.updated.id,saved.id);assert.equal(plan.updated.departure,saved.departure);assert.equal(plan.updated.seat,"12A");assert.equal(plan.updated.notes,"Local notes");
 assert.equal(flightDiscrepancies(plan.updated).departureMinutes,35);assert.equal(flightDiscrepancies(plan.updated).arrivalMinutes,null);
 assert.equal(planTravelImport([plan.updated],[update])[0].status,"duplicate");
 assert.equal(planTravelImport([saved],[{...update,actualSource:undefined}])[0].status,"conflict");
 const conflicting=normaliseRecord({...flight,actualDeparture:"2026-12-26T22:40+00:00",actualSource:"Another report"});
 assert.equal(planTravelImport([plan.updated],[conflicting])[0].status,"conflict");
 assert.equal(flightDiscrepancies(saved,saved.endMs+60*60000).arrivalUnconfirmed,true);
});
test("Airport GPS is a review flag, not a made-up actual flight time",()=>{
 const saved=normaliseRecord(flight),t=Date.parse(flight.departure);
 const points=[20,30].map(m=>({t:t+m*60000,lat:51.47,lng:-.46,accuracy:30}));
 const e=flightLocationEvidence(saved,points,undefined,t+60*60000);assert.equal(e.length,1);assert.equal(e[0].kind,"departure");assert.equal(saved.actualDeparture,undefined);
 assert.equal(flightLocationEvidence(saved,[points[0]],undefined,t+60*60000).length,0);
 assert.equal(flightLocationEvidence(saved,points.map(p=>({...p,accuracy:1000})),undefined,t+60*60000).length,0);
 assert.equal(flightLocationEvidence(saved,points,undefined,t).length,0);
});
test("Expanded import UI remains valid JSX and retains device timezone confirmation",()=>{
 for(const name of ["TravelImport.jsx","CalendarAddMenu.jsx","DailyActivityGrid.jsx"]){const c=readFileSync(new URL(name,import.meta.url),"utf8");parse(c,{sourceType:"module",plugins:["jsx"]});}
 const c=readFileSync(new URL("TravelImport.jsx",import.meta.url),"utf8");assert.match(c,/export default function TravelImport/);assert.match(c,/observedZoneRecord\(device.zone,device.at\)/);assert.match(c,/Confirm \{\(\{nutrition:"food logs"/);
});

test("Older shopping and food import shapes share the current native identity",()=>{const a=parseMixedImport(doc([shopping,nutrition]));const {type,estimated,...food}=nutrition;const b=parseMixedImport(doc([{...shopping,text:undefined,name:shopping.text},{...food,type:"food",nutritionEstimated:estimated}]));assert.deepEqual(a,b);});
test("Create a whole habit list without marking targets completed or awarding points",()=>{const raw={type:"habit",name:"Travel habits",habits:[{label:"Read",target:15,unit:"minutes"},{label:"Walk",target:20,unit:"minutes"}]};const [row]=parseMixedImport(doc([raw]));assert.deepEqual(parseMixedImport(doc([row])),[row]);const lists=addImportedHabits([list],[row]);assert.equal(lists.length,2);assert.equal(lists[1].categories.length,2);assert.equal(lists[1].categories[0].pointsPerServing,0);assert.equal(planMixedImport([],[],[row],{lists})[0].status,"duplicate");assert.equal(planMixedImport([],[],[row],{lists:[{...list,name:raw.name}]})[0].status,"conflict");assert.throws(()=>parseMixedImport(doc([{...raw,habits:[]}])));});
