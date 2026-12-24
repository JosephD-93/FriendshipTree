import {MUSCLE_GROUPS,muscleProfile,roleWeight} from "./muscleTrainingModel.js";
import {isPracticeSet,perceivedEffort} from "./setEffortModel.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
import {markBackupMutation} from "../services/backupMutationJournal.js";
import {markSyncHint} from "../services/syncMutationJournal.js";
import {readSleepArchive} from "./sleepArchive.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {readVitals,readinessFromSources,sleepDurationTarget} from "./sleepInsights.js";
export const RECOVERY_KEY="ft_training_recovery_v1",RECOVERY_EVENT="ft-training-recovery";
export const SORENESS_LEVELS=[["none","None","#63b99a"],["mild","Mild","#f7e8a5"],["moderate","Moderate","#ef9a53"],["severe","Severe","#e35d65"],["pain","Pain / injury concern","#831c53"]];
const ids=new Set(MUSCLE_GROUPS.map(g=>g[0])),levels=new Set(SORENESS_LEVELS.map(g=>g[0]));
const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00:00Z"))&&new Date(d+"T12:00:00Z").toISOString().slice(0,10)===d;
export function readRecoveryCheckins(storage=globalThis.localStorage){
 try{const raw=JSON.parse(storage.getItem(RECOVERY_KEY)||"{}"),out={};for(const [day,groups] of Object.entries(raw||{})){if(!validDay(day)||!groups||typeof groups!=="object")continue;const entries=Object.entries(groups).filter(([id,v])=>ids.has(id)&&levels.has(v));if(entries.length)out[day]=Object.fromEntries(entries)}return out}catch{return {}}
}
export function setSoreness(day,id,value,storage=globalThis.localStorage){
 if(!validDay(day)||!ids.has(id)||value!==""&&!levels.has(value))throw Error("Invalid recovery observation");
 const history=readRecoveryCheckins(storage),next={...history[day]};
 if(value==="")delete next[id];else next[id]=value;
 if(Object.keys(next).length)history[day]=next;else delete history[day];
 const before=storage.getItem(RECOVERY_KEY),after=JSON.stringify(history);storage.setItem(RECOVERY_KEY,after);markBackupMutation(RECOVERY_KEY,before,after,storage);markSyncHint(RECOVERY_KEY,before,after,storage);if(typeof window!=="undefined")window.dispatchEvent(new Event(RECOVERY_EVENT));return history;
}
const validMinutes=n=>Number.isFinite(n)&&n>0&&n<=1440;
export function recoverySleep(day,google={},storage=globalThis.localStorage){
 const archive=readSleepArchive(storage),vitals=readVitals(storage),main=sleepBlocks({sleepSegments:archive[day]||[]},day).find(b=>b.kind==="sleep"&&!b.estimated)||null;
 const estimate=readinessFromSources(day,main,archive,vitals,google),g=google[day]?.sleep?.minutes,n=main?.mins,target=sleepDurationTarget(storage);
 const preferred=estimate.source==="Google Health"&&validMinutes(g)?[g,"Google Health"]:validMinutes(n)?[n,"Health Connect"]:validMinutes(g)?[g,"Google Health"]:[null,null];
 return {day,minutes:preferred[0],sleepSource:preferred[1],target,readiness:Number.isFinite(estimate.score)?estimate.score:null,readinessSource:estimate.source,missing:estimate.missing||[],components:estimate.components||[]};
}
// Rolling intervals are anchored to now for today, or to the end of a historical day.
// A set's session start is used for historical attribution, not the time it was entered.
// This is observed exposure, not a predicted percentage of muscle repair.
export function muscleRecovery(rows,{day,now=Date.now(),checkins={},sleep=null}){
 const end=Math.min(now,+new Date(day+"T23:59:59.999")),start48=end-48*3600000,start24=end-24*3600000,seen=new Set(),groups=Object.fromEntries(MUSCLE_GROUPS.map(([id,label])=>[id,{id,label,all48:0,hard48:0,all24:0,last:null,rated48:0,soreness:checkins[day]?.[id]||null}]));
 let unknown=0,recorded=0,mapped=0;
 for(const r of rows){
  if(r.type!=="strength"||!r.id||seen.has(r.id)||!Number.isInteger(r.reps)||r.reps<1||isPracticeSet(r)||r.day>day||!Number.isFinite(r.startMs)||r.startMs>end||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now)continue;
  seen.add(r.id);const standard=muscleProfile(r.name,r.variant),personal=muscleProfile(r.name,r.variant,r.emphasis),p=standard&&personal?{...personal,roles:Object.fromEntries([...new Set([...Object.keys(standard.roles),...Object.keys(personal.roles)])].map(id=>[id,Math.max(standard.roles[id]||0,personal.roles[id]||0)]))}:standard,recent=r.startMs>=start48;
  if(recent){recorded++;if(p)mapped++;else unknown++;}
  if(!p)continue;const effort=perceivedEffort(r);
  for(const [id,role] of Object.entries(p.roles)){
   const g=groups[id],weight=roleWeight(role);
   if(!g||!weight)continue;
   g.last=Math.max(g.last??0,r.startMs);
   if(recent){g.all48+=weight;if(r.startMs>=start24)g.all24+=weight;if(["standard","hard","max"].includes(effort))g.rated48+=weight;if(["hard","max"].includes(effort))g.hard48+=weight;}
  }
 }
 const wholeBody=[];
 if(sleep&&validMinutes(sleep.minutes)&&sleep.minutes<sleep.target.min)wholeBody.push("Measured sleep below your duration target");
 // Reuse existing readiness estimate; low score is a contextual warning, not a muscle measure.
 if(sleep&&Number.isFinite(sleep.readiness)&&sleep.readiness<40)wholeBody.push("Low existing readiness estimate");
 const result=Object.values(groups).map(g=>{
  const reasons=[];let status="unknown";
  if(g.soreness==="pain"){status="pain";reasons.push("Pain or injury concern reported. Avoid aggravating movements; seek appropriate clinical advice if needed.");}
  else if(g.soreness==="severe"||g.soreness==="moderate"){status="caution";reasons.push("Moderate or severe soreness reported. Consider reducing or postponing demanding work.");}
  else if(g.hard48>0||g.soreness==="mild"){status="review";if(g.hard48>0)reasons.push("Demanding sets recorded in the previous 48 hours.");if(g.soreness==="mild")reasons.push("Mild soreness reported.");}
  else if(g.all48>0){status="review";reasons.push("Recent mapped training; effort or recovery may be unknown.");}
  else if(g.soreness==="none"){status="lessExposure";reasons.push("No mapped sets in 48 hours and no soreness reported; this is not proof of full recovery.");}
  else {reasons.push("Insufficient local recovery evidence.");}
  return {...g,status,reasons,hoursSince:g.last===null?null:Math.max(0,(end-g.last)/3600000)};
 });
 return {day,groups:result,wholeBody,recorded,mapped,unknown,hasSleep:validMinutes(sleep?.minutes),hasReadiness:Number.isFinite(sleep?.readiness)};
}
