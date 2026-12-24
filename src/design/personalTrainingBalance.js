import {MUSCLE_GROUPS,muscleProfile,roleWeight} from "./muscleTrainingModel.js";
import {isPracticeSet,effortBand} from "./setEffortModel.js";
import {eligibleRecordSets} from "./gymRecordsModel.js";
const DAY=86400000;
const date=d=>Date.parse(d+"T00:00:00Z"),fmt=t=>new Date(t).toISOString().slice(0,10),shift=(d,n)=>fmt(date(d)+DAY*n);
const median=xs=>{const s=[...xs].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length?s.length%2?s[i]:(s[i-1]+s[i])/2:null};
// A rolling seven-day exposure window versus four non-overlapping preceding
// seven-day windows. Empty log windows are not assumed to be rest weeks.
// Comparison is descriptive, not a safe-load threshold or recovery forecast.
export function personalTrainingBalance(rows,{day,now=Date.now()}={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day||"")||!Number.isFinite(date(day))||fmt(date(day))!==day)return null;
 const windows=Array.from({length:5},(_,i)=>({from:shift(day,-6-i*7),to:shift(day,-i*7),sets:0,mapped:0,days:new Set(),groups:Object.fromEntries(MUSCLE_GROUPS.map(([id])=>[id,{sets:0,hard:0,rated:0,days:new Set()}]))}));
 for(const r of eligibleRecordSets(rows,{to:day,now})){
  const age=(date(day)-date(r.day))/DAY,i=Math.floor(age/7);if(i<0||i>=5)continue;
  const w=windows[i];w.sets++;w.days.add(r.day);
  const p=muscleProfile(r.name,r.variant,r.emphasis);if(!p)continue;w.mapped++;
  const effort=effortBand(r);
  for(const [id,role] of Object.entries(p.roles)){const g=w.groups[id],weight=roleWeight(role);if(!g||!weight)continue;g.sets+=weight;g.days.add(r.day);if(effort!=="unknown")g.rated+=weight;if(effort==="demanding")g.hard+=weight;}
 }
 const recent=windows[0],history=windows.slice(1).filter(w=>w.sets>0&&w.mapped/w.sets>=.75);
 const coverage=recent.sets?recent.mapped/recent.sets:null;
 const groups=MUSCLE_GROUPS.map(([id,label])=>{
  const g=recent.groups[id],values=history.map(w=>w.groups[id].sets),typical=history.length>=3?median(values):null;
  const low=typical!==null?Math.min(...values):null,high=typical!==null?Math.max(...values):null;
  const status=coverage===null||coverage<.75||typical===null?"unknown":g.sets===0&&typical===0?"unrecorded":g.sets>high?"above":g.sets<low?"below":"within";
  return {id,label,sets:g.sets,hard:g.hard,rated:g.rated,days:g.days.size,typical,low,high,status,history:values};
 });
 return {day,from:recent.from,groups,coverage,historyWeeks:history.length,loggedDays:recent.days.size,mapped:recent.mapped,sets:recent.sets};
}
// Summarise actual check-ins; never interpolate missing symptom reports.
export function recoveryCheckinHistory(checkins,id,day,days=14){
 if(!MUSCLE_GROUPS.some(([key])=>key===id)||!Number.isFinite(date(day)))return [];
 const valid=new Set(["none","mild","moderate","severe","pain"]);
 return Array.from({length:days},(_,i)=>{const d=shift(day,i-days+1),level=checkins?.[d]?.[id];return {day:d,level:valid.has(level)?level:null}});
}
