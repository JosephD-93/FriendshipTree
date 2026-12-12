import test from "node:test";import assert from "node:assert/strict";
import {makeTaskTemplate,applyTaskTemplate,readTemplates,saveTemplates} from "./eventTemplates.js";
import {detectActivities,confirmDetectedTask,importTimelineVisits,liveLocationSuggestions,editLocationSuggestion,locationSuggestions,stageLiveLocationTasks} from "./activityDetection.js";
const day="2026-12-01",t=makeTaskTemplate({text:"Gym",durationMinutes:60,time:"",calendarKeywords:"Gym",workoutKeywords:"strength training",placeId:"gym-1",dimensionId:"health"},"t");
test("duration-only template round-trips without invented start",()=>{const m=new Map(),s={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};saveTemplates(s,[t]);const a=applyTaskTemplate({},readTemplates(s)[0]);assert.equal(a.time,"");assert.equal(a.durationMinutes,60);});
test("Maps imports semantic visits, not raw paths",()=>{const v=importTimelineVisits({semanticSegments:[{startTime:day+"T17:00:00",endTime:day+"T18:00:00",visit:{topCandidate:{placeId:"gym-1",placeLocation:{latLng:"1°, 2°"}}}},{timelinePath:[]}]});assert.equal(v.length,1);assert.equal(v[0].start,1020);assert.equal(v[0].placeId,"gym-1");});
test("calendar is a suggestion; overlapping evidence combines; confirmation deduplicates",()=>{const events=[{id:"c",title:"Gym",date:day,startTime:"17:00",endTime:"18:00"}],now=new Date(day+"T20:00:00").getTime(),input={templates:[t],events,day,now};assert.equal(detectActivities(input)[0].source,"calendar");const data={...input,workouts:[{type:"strength_training",date:day+"T17:05:00",duration:65}],visits:[{day,start:1015,end:1090,placeId:"gym-1",label:"Gym"}]};const matches=detectActivities(data);assert.equal(matches.length,1);assert.equal(matches[0].source,"workout");assert.equal(matches[0].evidence.length,3);const tasks=confirmDetectedTask([],matches[0]);assert.equal(tasks[0].done,true);assert.equal(tasks[0].durationMinutes,65);assert.equal(detectActivities({...data,tasks}).length,0);assert.equal(confirmDetectedTask(tasks,matches[0]),tasks);});

test("live queue needs recognised linked places and a completed ten-minute device visit; edits retain evidence",()=>{const place={id:"gym-1",name:"Gym",status:"recognised"},visit={day,start:1015,end:1090,placeId:"gym-1",label:"Gym",source:"device-location"},now=new Date(day+"T20:00:00").getTime(),input={templates:[t],places:[place],visits:[visit],now};const [c]=liveLocationSuggestions(input);assert.ok(c);assert.equal(liveLocationSuggestions({...input,places:[]}).length,0);assert.equal(liveLocationSuggestions({...input,visits:[{...visit,source:undefined}]}).length,0);assert.equal(liveLocationSuggestions({...input,visits:[{...visit,end:1020}]}).length,0);assert.equal(liveLocationSuggestions({...input,dismissed:[c.id]}).length,0);const edited=editLocationSuggestion(c,"Weights","17:20","18:00");const tasks=confirmDetectedTask([],edited);assert.equal(tasks[0].text,"Weights");assert.equal(tasks[0].durationMinutes,40);assert.equal(liveLocationSuggestions({...input,tasks}).length,0);assert.throws(()=>editLocationSuggestion(c,"Gym","18:00","17:00"));});

test("per-place rules detect short visits and filter long ones; historical scan is explicit",()=>{const p={id:"gym-1",name:"Gym",status:"recognised",taskDetection:{minMinutes:1,maxMinutes:8}},visits=[{day,start:1000,end:1003,placeId:p.id,source:"device-location"},{day,start:1100,end:1103,placeId:p.id},{day,start:1200,end:1220,placeId:p.id,source:"device-location"}],input={templates:[t],places:[p],visits,now:new Date(day+"T23:00:00").getTime()};assert.equal(liveLocationSuggestions(input).length,1);assert.equal(locationSuggestions({...input,historical:true}).length,2);assert.equal(locationSuggestions({...input,historical:true,from:"2026-12-02"}).length,0);const tasks=stageLiveLocationTasks([],input);assert.equal(tasks.length,1);assert.equal(tasks[0].done,false);assert.equal(tasks[0].durationMinutes,3);assert.equal(tasks[0].locationDetected,true);assert.equal(stageLiveLocationTasks(tasks,input),tasks);const scrapped=[{...tasks[0],scrapped:true}];assert.equal(stageLiveLocationTasks(scrapped,input),scrapped);assert.equal(liveLocationSuggestions({...input,places:[{...p,taskDetection:{enabled:false}}]}).length,0);});

test("a manually placed pin with empty aliases matches its native visit by own ID",()=>{const p={id:"gym-1",name:"Gym",status:"recognised",aliases:[],taskDetection:{minMinutes:1}},v={day,start:1000,end:1002,placeId:p.id,source:"device-location"};assert.equal(liveLocationSuggestions({templates:[t],places:[p],visits:[v],now:new Date(day+"T23:00:00").getTime()}).length,1);});

import {groupPendingLocationActivities,confirmPendingLocationActivities} from "./activityDetection.js";
test("bulk confirmation is grouped by template, preserves edited historical times and ignores future, manual, scrapped and completed tasks",()=>{
 const now=new Date("2026-12-05T20:00:00").getTime(),gym={id:"a",text:"Gym",templateId:"gym",locationDetected:true,category:"plan",scheduledDay:"2026-08-03",time:"12:25",durationMinutes:43,awards:{}},second={...gym,id:"b",scheduledDay:"2026-08-04",time:"16:45",durationMinutes:36},other={...gym,id:"shop",text:"Shopping",templateId:"shop"},manual={...gym,id:"manual",locationDetected:false},future={...gym,id:"future",scheduledDay:"2026-12-06"},scrapped={...gym,id:"scrap",scrapped:true},done={...gym,id:"done",done:true,completedDay:gym.scheduledDay};
 const all=[gym,second,other,manual,future,scrapped,done],groups=groupPendingLocationActivities(all,[],now);assert.equal(groups.length,2);assert.deepEqual(groups.find(g=>g.title==="Gym").tasks.map(t=>t.id),["b","a"]);
 const result=confirmPendingLocationActivities(all,["a","b","manual","future","scrap","done"],now);assert.equal(result[0].done,true);assert.equal(result[0].completedDay,gym.scheduledDay);assert.equal(result[0].time,gym.time);assert.equal(result[0].durationMinutes,43);assert.equal(result[1].completedDay,second.scheduledDay);assert.equal(result[2],other);for(let i=3;i<all.length;i++)assert.equal(result[i],all[i]);assert.equal(confirmPendingLocationActivities(result,["a","b"],now),result);
});

import {makeLocationActivity,saveLocationActivity} from "./locationActivityCreator.js";
import {readRoutines,weeklyProgress} from "./taskRoutines.js";
import {stageDetectedEvent,stageLiveLocationEvents,stageDetectedTask} from "./activityDetection.js";
test("location activity creator saves a linked task, routine or real event without any prior template",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},place={id:"gym",name:"Gym",status:"recognised",dimensionId:"health"},base={title:"Gym",durationMinutes:60,count:3};
 const task=saveLocationActivity(storage,{...base,kind:"task"},place,"t1",day);
 const routine=saveLocationActivity(storage,{...base,kind:"routine"},place,"t2",day);
 const event=saveLocationActivity(storage,{...base,kind:"event"},place,"e1",day);
 assert.equal(readTemplates(storage).length,3);assert.equal(task.template.detection.placeId,"gym");assert.equal(readRoutines(storage)[0].count,3);assert.equal(routine.template.routineId,routine.routine.id);assert.equal(event.template.kind,"event");assert.throws(()=>makeLocationActivity({...base,kind:"routine",count:0},place,"bad",day));assert.throws(()=>makeLocationActivity({...base,kind:"task"}, {...place,status:"unknown"},"bad",day));
 const visit={day,start:1000,end:1050,placeId:place.id,source:"device-location"},input={templates:[routine.template,event.template],places:[place],visits:[visit],now:new Date(day+"T23:00:00").getTime(),historical:true};
 const matches=locationSuggestions(input);assert.equal(matches.length,2);
 const r=matches.find(c=>c.template.id==="t2"),e=matches.find(c=>c.template.id==="e1");
 const tasks=stageDetectedTask([],r);assert.equal(tasks[0].routineId,routine.routine.id);assert.equal(tasks[0].done,false);
 const done=confirmDetectedTask(tasks,r);assert.equal(weeklyProgress(routine.routine,done,day),1);
 assert.deepEqual(stageDetectedTask([],e),[]);
 const events=stageDetectedEvent([],e);assert.equal(events[0].date,day);assert.equal(events[0].plannerStatus,"planned");assert.equal(events[0].locationDetected,true);assert.equal(events[0].startTime,"16:40");assert.equal(stageDetectedEvent(events,e),events);assert.equal(stageDetectedEvent(events,e,true)[0].plannerStatus,"completed");assert.equal(locationSuggestions({...input,events}).filter(c=>c.template.kind==="event").length,0);
 assert.equal(liveLocationSuggestions(input).length,2);assert.equal(liveLocationSuggestions({...input,historical:false}).length,0);assert.equal(stageLiveLocationEvents([], {...input,templates:[{...event.template,locationCreatedAt:day+"T00:00:00"}],historical:false}).length,1);
});

import {defaultLocationConditions,conditionalVisitRange,validateLocationConditions} from "./locationConditions.js";
test("per-activity IF rules match dates, weekdays and only the relevant part of a stay",()=>{
 const day="2026-12-06",now=new Date(day+"T23:00:00").getTime(),p={id:"parents",name:"Parents",status:"recognised",taskDetection:{minMinutes:10}},visit={day,placeId:p.id,start:600,end:1020,source:"device-location"};
 const condition={...defaultLocationConditions(),weekdays:[0],startTime:"12:00",endTime:"14:00",minMinutes:30,fromDate:day,toDate:day};
 const rule={id:"lunch",kind:"task",title:"Sunday lunch",durationMinutes:60,detection:{placeId:p.id,conditions:condition}};
 const input={places:[p],visits:[visit],templates:[rule],now};
 assert.deepEqual(conditionalVisitRange(visit,condition),{start:720,end:840});
 assert.equal(conditionalVisitRange({...visit,day:"2026-12-07"},condition),null);
 assert.equal(conditionalVisitRange(visit,{...condition,weekdays:[1]}),null);
 assert.equal(conditionalVisitRange(visit,{...condition,minMinutes:121}),null);
 assert.equal(conditionalVisitRange(visit,{...condition,mode:"off"}),null);
 assert.throws(()=>validateLocationConditions({...condition,startTime:"15:00",endTime:"12:00"}));
 assert.equal(locationSuggestions({...input,historical:true}).length,1);
 assert.equal(stageLiveLocationTasks([],input).length,0);
 const auto={...rule,detection:{...rule.detection,conditions:{...condition,mode:"automatic"}}};
 const tasks=stageLiveLocationTasks([],{...input,templates:[auto]});assert.equal(tasks.length,1);assert.equal(tasks[0].time,"12:00");assert.equal(tasks[0].durationMinutes,120);assert.equal(tasks[0].done,false);
 assert.equal(tasks[0].activityEvidence[0].visitDetails.visitStart,600);assert.equal(tasks[0].activityEvidence[0].visitDetails.visitEnd,1020);
 assert.equal(stageLiveLocationTasks(tasks,{...input,templates:[auto]}),tasks);
});

import {removeLocationTaskOccurrences,suppressLocationTaskOccurrences,locationOccurrenceSuppressed} from "./activityDetection.js";
test("location-task deletion scopes keep other tasks and visits intact and suppress re-detection",()=>{
 const p={id:"parents",name:"Parents",status:"recognised"};
 const template={id:"visit-parents",title:"Visit parents",kind:"task",durationMinutes:60,detection:{placeId:p.id}};
 const other={...template,id:"help-parents",title:"Help parents"};
 const visits=["2026-12-04","2026-12-05","2026-12-06"].map(day=>({day,placeId:p.id,start:600,end:660,source:"device-location"}));
 const input={places:[p],visits,templates:[template,other],now:new Date("2026-12-07T12:00:00").getTime()};
 const tasks=stageLiveLocationTasks([],input),chosen=tasks.find(t=>t.templateId===template.id&&t.scheduledDay==="2026-12-05");
 assert.ok(chosen);assert.equal(tasks.length,6);
 const ids=scope=>removeLocationTaskOccurrences(tasks,chosen,scope).filter(t=>t.scrapped).map(t=>t.scheduledDay).sort();
 assert.deepEqual(ids("one"),["2026-12-05"]);
 assert.deepEqual(ids("past"),["2026-12-04","2026-12-05"]);
 assert.deepEqual(ids("future"),["2026-12-05","2026-12-06"]);
 assert.deepEqual(ids("all"),["2026-12-04","2026-12-05","2026-12-06"]);
 for(const scope of ["past","future","all"]){
  const templates=suppressLocationTaskOccurrences(input.templates,chosen,scope);
  assert.equal(templates[1],other);
  const candidates=locationSuggestions({...input,templates,historical:true});
  assert.equal(candidates.filter(c=>c.template.id===other.id).length,3);
  assert.equal(candidates.filter(c=>c.template.id===template.id).length,scope==="all"?0:1);
  assert.equal(locationOccurrenceSuppressed(templates[0],"another-place","2026-12-05",600),false);
 }
 const removed=removeLocationTaskOccurrences(tasks,chosen,"one");
 assert.equal(liveLocationSuggestions({...input,tasks:removed}).length,0);
 assert.equal(visits.length,3);assert.ok(tasks.every(t=>!t.scrapped));
});

test("explicit manual location edit updates a previously staged event but automatic replay does not",()=>{
 const c={id:"gym-visit",template:{id:"gym",kind:"event",title:"Gym",color:"#123456"},source:"visit",sourceId:"gym",day:"2026-12-11",start:1020,end:1080,label:"Gym",evidence:[{id:"gym-visit",source:"visit",sourceId:"gym",day:"2026-12-11",start:1020,end:1080}]};
 const events=stageDetectedEvent([],c),next={...c,end:1140,evidence:[{...c.evidence[0],end:1140}]};
 assert.equal(stageDetectedEvent(events,next),events);const edited=stageDetectedEvent(events,{...next,manualAdjustment:true});assert.equal(edited.length,1);assert.equal(edited[0].endTime,"19:00");assert.equal(edited[0].activityEvidence[0].end,1140);
});
