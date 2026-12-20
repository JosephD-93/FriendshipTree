import test from "node:test";import assert from "node:assert/strict";
import {sleepPaint,readinessPaint,stageSummary,vitalMean,readinessEstimate,sleepHistory} from "./sleepInsights.js";
test("sleep fills at seven hours; colour evolves above full and long sleep stays full",()=>{assert.equal(sleepPaint(210).fill,.5);assert.equal(sleepPaint(420).fill,1);assert.equal(sleepPaint(600).fill,1);assert.notEqual(sleepPaint(420).color,sleepPaint(540).color);assert.notEqual(sleepPaint(540).color,sleepPaint(600).color);assert.equal(sleepPaint(null).fill,0);});
test("readiness completes at moderate recovery and continues changing hue",()=>{assert.equal(readinessPaint(15).fill,.5);assert.equal(readinessPaint(30).fill,1);assert.equal(readinessPaint(90).fill,1);assert.notEqual(readinessPaint(30).color,readinessPaint(90).color);});
test("stages count overlaps once and never turn absent intervals into awakenings",()=>{const a="2026-12-08T00:00:00Z",b="2026-12-08T08:00:00Z";const x=stageSummary([{start:a,end:b,state:"asleep"},{start:a,end:"2026-12-08T01:00:00Z",state:"deep"},{start:a,end:"2026-12-08T01:00:00Z",state:"deep"}],{bedtime:a,waketime:b});assert.equal(x.total,480);assert.equal(x.minutes.deep,60);assert.equal(x.awake,null);assert.equal(stageSummary([],{bedtime:a,waketime:b}).efficiency,null);assert.equal(stageSummary([],{estimated:true}),null);});
test("vitals respect the time window and missing samples stay null",()=>{const a="2026-12-08T00:00:00Z",b="2026-12-08T08:00:00Z";assert.equal(vitalMean([{startDate:a,value:50},{startDate:"2026-12-08T14:00:00Z",value:100}],"heartRate",a,b),50);assert.equal(vitalMean([],"heartRate",a,b),null);assert.equal(readinessEstimate("2026-12-08",{mins:480}, {},{}),null);});
test("history excludes selected day and only uses measured nights",()=>{const archive={"2026-12-07":[{start:"2026-12-06T23:00:00",end:"2026-12-07T07:00:00",state:"asleep"}],"2026-12-08":[{start:"2026-12-07T23:00:00",end:"2026-12-08T07:00:00",state:"asleep"}]};assert.equal(sleepHistory(archive,"2026-12-08",30).length,1);});

import {sleepCycles,distribution,groupHeart,displayPrefs,cycleColors,nightStagePath,sleepStageRing,heartChartScale,stageRingLabels,NIGHT_CURVATURE} from "./healthDashboardModel.js";
test("cycle metrics exclude incomplete and unknown segments; colours use chronological green before blue",()=>{const s=(a,b,state)=>({start:a*60000,end:b*60000,state});const a=sleepCycles([s(0,20,"light"),s(20,40,"deep"),s(40,55,"light"),s(55,65,"rem"),s(65,85,"light"),s(85,90,"unknown"),s(90,110,"light")]);assert.equal(a.count,1);assert.equal(a.median,65);assert.equal(a.cv,null);assert.equal(a.deepLatency,20);assert.equal(a.cycles[1].complete,false);assert.equal(cycleColors[3],"#70c998");});
test("heart ranges are percentiles, not extremes; missing workout permission does not misclassify daytime",()=>{assert.equal(distribution([40,60,80,100,200]).median,80);assert.equal(distribution([40,60,80,100,200]).p90,160);const sample={startDate:"2026-12-08T12:00:00Z",value:80};const d=groupHeart([sample],[],null,Date.parse("2026-12-08"),Date.parse("2026-12-09"));assert.equal(d.day,null);assert.equal(d.exercise,null);assert.equal(displayPrefs({getItem:()=>null}).full,false);});

test("full-night smoothing is fixed at 88%, toggle persists independently and never joins unknown stages",()=>{
 const prefs=value=>displayPrefs({getItem:()=>JSON.stringify(value)});
 assert.equal(prefs({smooth:false}).nightCurvature,88);assert.equal(prefs({}).nightCurve,true);assert.equal(NIGHT_CURVATURE,88);assert.equal(prefs({nightCurvature:0}).nightCurvature,88);assert.equal(prefs({nightCurvature:105}).nightCurvature,88);assert.equal(prefs({nightCurve:false}).nightCurve,false);
 const stages=[{start:0,end:10,state:"light"},{start:10,end:30,state:"deep"},{start:30,end:35,state:"unknown"},{start:35,end:50,state:"rem"}];
 const x=v=>v,y=s=>({light:2,deep:3,rem:1})[s];
 assert.equal(nightStagePath(stages,x,y,0),"M 0 2 H 10 V 3 H 30 M 35 1 H 50");
 const smooth=nightStagePath(stages,x,y,88);assert.match(smooth,/ C /);assert.match(smooth,/H 30 M 35 1 H 50$/);assert.equal(stages[0].end,10);
});
test("sleep stage ring embeds exact durations, with short-arc labels placed outside without changing proportions",()=>{
 const r=sleepStageRing({light:240,deep:90,REM:90,awake:30,unknown:30});
 assert.equal(r.total,480);assert.equal(r.asleep,420);assert.equal(r.segments.at(-1).end,1);assert.equal(sleepStageRing({}).segments.length,0);const sample=sleepStageRing({light:230,deep:99,rem:101,awake:4});const labels=stageRingLabels(sample.segments);assert.equal(labels.find(x=>x.state==="light").text,"3h 50m");assert.equal(labels.find(x=>x.state==="light").embedded,true);assert.equal(labels.find(x=>x.state==="awake").embedded,false);assert.equal(labels.find(x=>x.state==="awake").text,"4m");assert.equal(labels.at(-1).end,1);
});
test("resting estimate expands shared scale without changing daytime percentiles",()=>{
 const day=distribution([63,77,89]);const d={day};
 assert.deepEqual(heartChartScale(d,false,false,39),{lo:20,hi:100,hasResting:true});assert.equal(day.median,77);
 assert.equal(heartChartScale(null,false,false,null),null);assert.deepEqual(heartChartScale(null,false,false,59),{lo:40,hi:60,hasResting:true});
});

import {readinessFromSources} from "./sleepInsights.js";
test("readiness uses complete provider-specific Google history even without native data",()=>{const day="2026-12-10",rows={};for(let d=1;d<=10;d++){const key="2026-12-"+String(d).padStart(2,"0");rows[key]={sleep:{minutes:450},"daily-heart-rate-variability":30,"daily-resting-heart-rate":60}}const r=readinessFromSources(day,null,{}, {},rows);assert.equal(r.source,"Google Health");assert.equal(r.n,9);assert.equal(r.recentN,7);assert.ok(r.score>=0&&r.score<=100);delete rows[day]["daily-heart-rate-variability"];const missing=readinessFromSources(day,null,{}, {[day]:{heartRateVariability:30}},rows);assert.equal(missing.score,null);assert.ok(missing.missing.includes("HRV"));});

import {fitVibeReadiness} from "./sleepInsights.js";
test("FitVibe uses same-day deep HRV, never average HRV, and only earlier baseline nights",()=>{
 const day="2026-12-10",rows={};
 for(let d=1;d<=9;d++)rows["2026-12-"+String(d).padStart(2,"0")]={sleep:{minutes:480},deepSleepHrv:30+d,"daily-resting-heart-rate":55+d,"daily-heart-rate-variability":40};
 rows[day]={sleep:{minutes:480},deepSleepHrv:35,"daily-resting-heart-rate":60,"daily-heart-rate-variability":1};
 assert.equal(fitVibeReadiness(day,rows).score,50);
 rows[day].deepSleepHrv=45;assert.ok(fitVibeReadiness(day,rows).score>50);
 rows[day]["daily-resting-heart-rate"]=80;assert.ok(fitVibeReadiness(day,rows).score<90);
 delete rows[day].deepSleepHrv;assert.equal(fitVibeReadiness(day,rows).score,null);
 assert.ok(fitVibeReadiness(day,rows).missing.includes("deep-sleep HRV"));
});
test("custom readiness decreases with sleep shortfall and high RHR, independently of FitVibe",()=>{
 const day="2026-12-10",rows={};
 for(let d=1;d<=10;d++)rows["2026-12-"+String(d).padStart(2,"0")]={sleep:{minutes:480},deepSleepHrv:40,"daily-resting-heart-rate":60,"daily-heart-rate-variability":40};
 const good=readinessFromSources(day,null,{}, {},rows);
 rows[day].sleep.minutes=240;
 const short=readinessFromSources(day,null,{}, {},rows);
 assert.ok(short.score<good.score);assert.equal(short.fitVibe.score,good.fitVibe.score);
 rows[day]["daily-resting-heart-rate"]=70;assert.ok(readinessFromSources(day,null,{}, {},rows).score<short.score);
 assert.equal(readinessPaint(5).flicker,"very-low");assert.equal(readinessPaint(25).flicker,"low");assert.equal(readinessPaint(45).flicker,"below");assert.equal(readinessPaint(75).flicker,"steady");assert.equal(readinessPaint(null).flicker,undefined);
});

test("recovery contributors reconcile to the displayed weighted score",()=>{
 const day="2026-12-10",rows={};for(let d=1;d<=10;d++)rows["2026-12-"+String(d).padStart(2,"0")]={sleep:{minutes:450}, "daily-heart-rate-variability":30,"daily-resting-heart-rate":60};
 const r=readinessFromSources(day,null,{}, {},rows);assert.equal(r.components.length,3);assert.equal(Math.round(r.components.reduce((n,p)=>n+p.score*p.weight,0)),r.score);assert.ok(r.components.every(p=>p.score>=0&&p.score<=100));assert.equal(r.components.find(p=>p.key==="hrv").baseline,30);
});

import {architectureNight,personalStageRanges,cycleComposition,activitySleepPatterns,confirmedActivityDays} from "./sleepArchitectureAnalysis.js";
test("architecture uses classified measured stages, similar duration baseline and never rates unclassified gaps",()=>{const start="2026-12-09T22:00:00Z",end="2026-12-10T06:00:00Z";const sleep={start,end,minutes:480},segments=[{start,end:"2026-12-10T02:00:00Z",state:"light"},{start:"2026-12-10T02:00:00Z",end:"2026-12-10T04:00:00Z",state:"deep"},{start:"2026-12-10T04:00:00Z",end,state:"rem"}];const n=architectureNight(sleep,segments);assert.equal(n.percentages.light,50);assert.equal(n.percentages.deep,25);assert.equal(n.percentages.rem,25);assert.equal(architectureNight(sleep,segments.slice(0,1)),null);assert.equal(personalStageRanges(n,Array(6).fill(n)),null);assert.equal(personalStageRanges(n,[...Array(7).fill(n),{...n,minutes:300}]).matched,true);assert.equal(cycleComposition(n.cycles.cycles[0]).deep,120);});
test("activity comparisons use completed bedtime dates and require seven observations per group",()=>{const tasks=[],history=[];for(let d=1;d<=14;d++){const day="2026-12-"+String(d).padStart(2,"0");tasks.push({done:true,text:d<=7?"Gym":"Read",completedDay:day});history.push({start:day+"T12:00:00",minutes:d<=7?480:420});}assert.equal(activitySleepPatterns(history,tasks,[])[0].difference,60);assert.equal(activitySleepPatterns(history.slice(0,13),tasks,[]).length,0);assert.equal(confirmedActivityDays([{done:false,text:"Gym",completedDay:"2026-12-01"}],[]).size,0);});

import {cycleBarScale} from "./sleepArchitectureAnalysis.js";
import {saveMood,readMood,deleteMood,moodPatterns,morningComparison,emotionGroup,valenceRating} from "./stateOfMind.js";
test("cycle bars share a scale, median occupies 80% unless longer cycles need space",()=>{const a=cycleBarScale([{minutes:70,complete:true},{minutes:90,complete:true},{minutes:100,complete:true}]);assert.equal(a.median,90);assert.equal(a.median/a.max,.8);assert.equal(cycleBarScale([{minutes:70,complete:true},{minutes:90,complete:true},{minutes:150,complete:false}]).max,150);});
test("mood entries preserve mixed feelings and distinguish moments, day mood and morning check-ins",()=>{const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};const base={day:"2020-01-01",time:"08:00",mood:4};const m=saveMood(storage,{...base,kind:"moment",emotions:["Calm","Anxious"]});saveMood(storage,{...base,kind:"day"});saveMood(storage,{...base,kind:"morning",energy:2});saveMood(storage,{...base,kind:"morning",energy:3});assert.equal(readMood(storage).length,3);assert.deepEqual(readMood(storage).find(x=>x.id===m.id).emotions,["Calm","Anxious"]);assert.equal(readMood(storage).find(x=>x.kind==="morning").energy,3);assert.equal(moodPatterns(readMood(storage),base.day).momentCount,1);assert.equal(morningComparison(readMood(storage),base.day,()=>70).energy,null);deleteMood(storage,m.id);assert.equal(readMood(storage).length,2);assert.equal(emotionGroup(80,10),"calm");assert.equal(valenceRating(100),5);});

import {inlineSleepStages} from "./sleepInsights.js";
test("inline sleep chart falls back to recorded Google stages without inventing stages",()=>{
 const start="2026-12-12T23:00:00Z",end="2026-12-13T07:00:00Z",main={bedtime:start,waketime:end};
 const segments=[{start,end,state:"light"}];
 assert.equal(inlineSleepStages(main,segments,null).source,"Health Connect");
 assert.equal(inlineSleepStages(main,[{start,end,state:"asleep"}],{start,end,segments}).source,"Google Health");
 assert.equal(inlineSleepStages({...main,estimated:true},[],null),null);
 assert.equal(inlineSleepStages(main,[{start,end,state:"asleep"}],{start,end,stages:{light:480}}),null);
});

import {circularClockMedian,estimatedSleepComparison,estimatedBarClock,sleepDurationTarget,inlineSleepEfficiency} from "./sleepInsights.js";
test("estimated sleep uses circular personal medians, separate target and consistency bands",()=>{
 assert.equal(circularClockMedian([1430,10]),0);
 assert.equal(circularClockMedian([1410,0,30]),0);
 assert.equal(circularClockMedian([null,undefined]),null);
 const history=[{bedtime:"2026-12-01T23:30:00",waketime:"2026-12-02T07:00:00",mins:450},{bedtime:"2026-12-02T00:00:00",waketime:"2026-12-02T07:30:00",mins:450},{bedtime:"2026-12-03T00:30:00",waketime:"2026-12-03T08:00:00",mins:450}];
 const main={bedtime:"2026-12-04T03:00:00",waketime:"2026-12-04T09:20:00",mins:380};
 const c=estimatedSleepComparison(main,history);
 assert.equal(c.bars[0].typical,450);assert.equal(c.bars[0].lo,420);assert.equal(c.bars[0].status,"near");
 assert.equal(c.bars[1].actual,180);assert.equal(c.bars[1].status,"outside");
 assert.equal(estimatedBarClock(c.bars[1].typical,c.bars[1].anchor),0);
 assert.equal(c.bars[2].status,"near");assert.equal(c.title,"Potentially reduced readiness");
 assert.equal(estimatedSleepComparison(main,history.slice(0,1)).bars[1].lo,null);
 const missing=estimatedSleepComparison({mins:null,waketime:null,bedtime:null},[]);
 assert.equal(missing.bars[0].actual,null);assert.equal(missing.bars[0].typical,null);assert.equal(missing.status,"unknown");
 assert.equal(estimatedSleepComparison({...history[1]},history).status,"within");
});
test("duration targets are validated; efficiency requires recorded sleep information",()=>{
 assert.deepEqual(sleepDurationTarget({getItem:()=>null}),{min:420,max:540});
 assert.deepEqual(sleepDurationTarget({getItem:()=>JSON.stringify({min:450,max:510})}),{min:450,max:510});
 assert.deepEqual(sleepDurationTarget({getItem:()=>JSON.stringify({min:600,max:300})}),{min:420,max:540});
 assert.equal(inlineSleepEfficiency({estimated:true},[],null,null),null);
 assert.equal(inlineSleepEfficiency({},[],{minutes:420,awake:60},null),87.5);
 assert.equal(inlineSleepEfficiency({},[],{minutes:420},null),null);
});

import {overnightAwake} from "./healthDashboardModel.js";
import {stagePlot,stageValuePosition,stageValueStatus,stageChartPrefs} from "./sleepArchitectureAnalysis.js";
test("overnight awake excludes settling, final waking and unknown gaps; clips the 30 minute boundary",()=>{
 const s=(a,b,state)=>({start:a*60000,end:b*60000,state});
 const timeline=[s(0,10,"awake"),s(10,35,"light"),s(35,45,"awake"),s(45,100,"deep"),s(100,110,"unknown"),s(110,120,"awake"),s(120,190,"rem"),s(190,200,"awake")];
 const a=overnightAwake(timeline);assert.equal(a.minutes,15);assert.equal(a.observedMinutes,140);assert.equal(a.count,2);assert.equal(a.percent,100*15/140);
 assert.equal(overnightAwake([s(0,10,"awake"),s(10,200,"light"),s(200,210,"awake")]).minutes,0);
 assert.equal(overnightAwake([s(0,20,"light")]),null);
 assert.equal(sleepCycles([s(0,10,"awake"),s(10,200,"light"),s(200,210,"awake")]).awakenings,0);
});
test("centred stage chart shares a median origin and never clips current values or reference limits",()=>{
 const night={percentages:{light:75,deep:5,rem:20},summary:{minutes:{light:300,deep:20,rem:80}}};
 const personal={ranges:{light:{lo:50,hi:65,median:58},deep:{lo:14,hi:23,median:19},rem:{lo:20,hi:28,median:23}}};
 const centred=stagePlot(night,personal,"centred",true);assert.equal(centred.mode,"centred");
 for(const row of centred.rows){assert.equal(stageValuePosition(row.usual.median,row,centred),.5);for(const v of [row.value,row.lo,row.hi,row.usual.lo,row.usual.hi])assert.ok(stageValuePosition(v,row,centred)>=0&&stageValuePosition(v,row,centred)<=1);}
 assert.equal(stageValueStatus(centred.rows[0]),"above");assert.equal(stageValueStatus(centred.rows[1]),"below");assert.equal(stageValueStatus(centred.rows[2]),"usual");
 assert.equal(stagePlot(night,null,"centred").mode,"absolute");assert.equal(stagePlot(night,personal,"absolute").max,80);
 assert.equal(stagePlot({...night,percentages:{light:92,deep:3,rem:5}},personal,"absolute").max,100);
 assert.deepEqual(stageChartPrefs({getItem:()=>null}),{mode:"centred",grid:true,population:true});
});

import {cyclePlot,cycleChartPrefs} from "./sleepArchitectureAnalysis.js";
test("compact cycle bars retain a shared time scale and include tiny and unknown segments",()=>{
 const s=(a,b,state)=>({start:a*60000,end:b*60000,state});
 const a=cyclePlot([{start:0,minutes:90,complete:true,segments:[s(0,50,"light"),s(50,51,"deep"),s(51,90,"rem")]},{start:90*60000,minutes:150,complete:false,segments:[s(90,160,"light"),s(160,230,"rem")]}]);
 assert.equal(a.max,150);assert.equal(a.median,90);
 assert.equal(a.rows[0].segments.find(s=>s.key==="deep").minutes,1);
 assert.equal(a.rows[1].segments.at(-1).key,"unknown");assert.equal(a.rows[1].segments.at(-1).end,150);
 assert.equal(cyclePlot([{minutes:20,complete:false,segments:[s(0,20,"light")]}]).median,null);
 assert.deepEqual(cycleChartPrefs({getItem:()=>null}),{grid:true,median:true,labels:true});
});

import {workoutWindows,confirmedExerciseWindows,mergeExerciseWindows} from "./healthDashboardModel.js";
test("exercise heart chart uses native and cached workout windows without duplicate readings",()=>{
 const day="2026-12-18",start=Date.parse(day+"T00:00:00"),end=start+86400000;
 const samples=[{startDate:day+"T15:15:00",value:120},{startDate:day+"T15:30:00",value:150},{startDate:day+"T16:30:00",value:70}];
 const cache=workoutWindows([{date:day+"T15:00:00",duration:60}],"cache");
 const native=[{startDate:day+"T15:00:00",endDate:day+"T16:00:00"}];
 const sleep=[{start:day+"T00:00:00",end:day+"T07:00:00"}];
 let result=groupHeart(samples,sleep,native,start,end,cache);
 assert.equal(result.exercise.n,2);assert.equal(result.exercise.median,135);assert.equal(result.exerciseSessions,1);assert.equal(result.day.n,1);
 result=groupHeart(samples,sleep,null,start,end,cache);assert.equal(result.exercise.n,2);assert.equal(result.day,null);assert.equal(result.workoutCoverage,false);
 assert.equal(groupHeart([],sleep,native,start,end).exerciseSessions,1);
 assert.equal(workoutWindows([{startDate:day+"T15:00:00",duration:3600}])[0].end,cache[0].end);
});
test("only confirmed exercise activities provide extra exercise windows",()=>{
 const event={date:"2026-12-18",startTime:"15:00",endTime:"16:00",title:"Climbing"};
 const rows=confirmedExerciseWindows([{...event,plannerStatus:"planned"},{...event,plannerStatus:"completed"},{...event,title:"Chemistry lesson",plannerStatus:"completed"},{...event,plannerStatus:"completed",allDay:true}]);
 assert.equal(rows.length,1);assert.equal(rows[0].end-rows[0].start,3600000);
 assert.equal(mergeExerciseWindows(rows,rows).length,1);
});

test("exercise sessions expose observed ranges without fabricating heart rate or recovery",()=>{const start=Date.parse("2026-12-18T00:00:00Z"),m=n=>start+n*60000,samples=[{start:m(600),value:120},{start:m(620),value:160},{start:m(630),value:145},{start:m(631),value:120}];const result=groupHeart(samples,[],[{start:m(600),end:m(630)},{start:m(700),end:m(730)}],start,m(1440));assert.equal(result.sessions.length,2);assert.equal(result.sessions[0].range.median,140);assert.equal(result.sessions[0].recovery,25);assert.equal(result.sessions[0].first,m(600));assert.equal(result.sessions[1].range,null);assert.equal(result.sessions[1].recovery,null);assert.equal(result.sleepCoverage,false);});
test("optional long-awake filter counts adjacent awake segments as one episode and excludes gaps",()=>{const s=(a,b,state)=>({start:a*60000,end:b*60000,state});const timeline=[s(0,60,"light"),s(60,75,"awake"),s(75,90,"awake"),s(90,120,"deep"),s(120,130,"awake"),s(130,140,"unknown"),s(140,150,"awake"),s(150,210,"rem")];const a=overnightAwake(timeline,30);assert.equal(a.minutes,30);assert.equal(a.count,1);assert.equal(a.observedMinutes,170);assert.equal(overnightAwake(timeline,0).minutes,50);});
