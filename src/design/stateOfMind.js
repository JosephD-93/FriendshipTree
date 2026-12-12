import {calendarDateKey} from "./calendarWeek.js";
import {median} from "./sleepInsights.js";
export const MOOD_KEY="ft_state_of_mind_v1",MOOD_EVENT="ft-state-of-mind-updated";
export const moodColors=["#e46c6c","#dba36d","#d4c176","#a7cb91","#69c899"];
export const moodLabels=["Very unpleasant","Unpleasant","Neutral","Pleasant","Very pleasant"];
export const feelings={tense:["Anxious","Angry","Frustrated","Overwhelmed","Stressed","Afraid"],low:["Sad","Lonely","Disappointed","Discouraged","Bored","Grieving"],energised:["Excited","Inspired","Motivated","Joyful","Proud","Enthusiastic"],calm:["Content","Relaxed","Peaceful","Grateful","Loved","Hopeful"],mixed:["Uncertain","Reflective","Curious","Indifferent","Mixed feelings"]};
export const influences=["Sleep","Work","Exercise","Relationships","Nutrition","Finances","Environment","Personal thoughts","Rest","Health"];
const rating=n=>Number.isInteger(n)&&n>=1&&n<=5;
const coordinate=n=>Number.isFinite(n)&&n>=0&&n<=100;
export function emotionGroup(valence,activation){if(!coordinate(valence)||!coordinate(activation)||valence>=40&&valence<=60)return "mixed";return valence>60?activation>=50?"energised":"calm":activation>=50?"tense":"low";}
export function valenceRating(n){return coordinate(n)?Math.min(5,Math.floor(n/20)+1):null;}
export function readMood(storage){try{const a=JSON.parse(storage.getItem(MOOD_KEY)||"[]");return Array.isArray(a)?a.filter(x=>x&&typeof x.id==="string"&&["moment","day","morning"].includes(x.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)&&rating(x.mood)):[]}catch{return [];}}
export function saveMood(storage,input){
 if(!["moment","day","morning"].includes(input.kind)||!rating(input.mood)||!/^\d{4}-\d{2}-\d{2}$/.test(input.day)||input.day>calendarDateKey(new Date())||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time||""))throw Error("Choose a valid date, time and mood.");
 if(input.day===calendarDateKey(new Date())&&+new Date(input.day+"T"+input.time)>Date.now())throw Error("Choose a time that has already happened.");
 const rows=readMood(storage),id=input.kind==="moment"?(input.id||globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+Math.random()):input.day+":"+input.kind;
 const item={id,day:input.day,time:input.time,kind:input.kind,mood:input.mood,valence:coordinate(input.valence)?input.valence:null,activation:coordinate(input.activation)?input.activation:null,emotions:[...new Set((input.emotions||[]).filter(x=>typeof x==="string").map(x=>x.slice(0,80)))].slice(0,20),influences:[...new Set((input.influences||[]).filter(x=>typeof x==="string").map(x=>x.slice(0,120)))].slice(0,20),note:String(input.note||"").slice(0,2000),updatedAt:new Date().toISOString()};
 if(item.kind==="morning")for(const key of ["rested","energy","clarity"])item[key]=rating(input[key])?input[key]:null;
 storage.setItem(MOOD_KEY,JSON.stringify([...rows.filter(x=>x.id!==id),item]));return item;
}
export function deleteMood(storage,id){storage.setItem(MOOD_KEY,JSON.stringify(readMood(storage).filter(x=>x.id!==id)));}
export function dayMood(rows,day){return rows.filter(x=>x.day===day).sort((a,b)=>a.time.localeCompare(b.time));}
export function moodPatterns(rows,day,days=30){
 const recent=rows.filter(x=>x.day<=day&&Date.parse(day)-Date.parse(x.day)<days*86400000),moment=recent.filter(x=>x.kind==="moment"),daily=recent.filter(x=>x.kind==="day"),byDay=new Map();
 for(const e of moment){const a=byDay.get(e.day)||[];a.push(e.mood);byDay.set(e.day,a);}
 const emotions=new Map();for(const e of moment)for(const label of e.emotions||[])emotions.set(label,(emotions.get(label)||0)+1);
 const associations=[];for(const influence of new Set(moment.flatMap(e=>e.influences||[]))){const tagged=moment.filter(e=>e.influences?.includes(influence)),other=moment.filter(e=>!e.influences?.includes(influence));const dailyMedians=group=>{const m=new Map();for(const e of group){const a=m.get(e.day)||[];a.push(e.mood);m.set(e.day,a);}return [...m.values()].map(median);};const a=dailyMedians(tagged),b=dailyMedians(other);if(a.length>=7&&b.length>=7)associations.push({influence,withN:a.length,otherN:b.length,withMedian:median(a),otherMedian:median(b)});}
 return {momentCount:moment.length,dayCount:daily.length,emotions:[...emotions].sort((a,b)=>b[1]-a[1]),dailyMedian:median(daily.map(x=>x.mood)),variation:median([...byDay.values()].filter(a=>a.length>=2).map(a=>Math.max(...a)-Math.min(...a))),associations};
}
export function morningComparison(rows,day,readinessForDay){
 const pairs=rows.filter(e=>e.kind==="morning"&&e.day<=day&&Date.parse(day)-Date.parse(e.day)<90*86400000).map(e=>({e,score:readinessForDay(e.day)})).filter(x=>Number.isFinite(x.score));
 const result={n:pairs.length,rested:null,energy:null,clarity:null,mood:null};
 for(const k of ["rested","energy","clarity","mood"]){const a=pairs.filter(p=>rating(p.e[k]));if(a.length<14)continue;const low=a.filter(p=>p.score<65),high=a.filter(p=>p.score>=65);if(low.length>=7&&high.length>=7)result[k]={low:median(low.map(x=>x.e[k])),high:median(high.map(x=>x.e[k])),lowN:low.length,highN:high.length};}return result;
}

// Keep the existing moment/day/morning schema and sync compatibility. A stable
// moment ID distinguishes the two optional daily check-ins without new kinds.
export const MOOD_PRESETS=[{id:"moment",kind:"moment",label:"Right now"},{id:"morning",kind:"morning",label:"Morning",time:"08:00"},{id:"after-work",kind:"moment",label:"After work",time:"17:00"},{id:"before-bed",kind:"moment",label:"Before bed",time:"22:00"},{id:"day",kind:"day",label:"Overall day"}];
export function moodPreset(entry){if(entry?.kind!=="moment")return entry?.kind||"moment";return MOOD_PRESETS.find(p=>p.kind==="moment"&&p.id!=="moment"&&entry.id===entry.day+":"+p.id)?.id||"moment"}
