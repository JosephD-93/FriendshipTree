// Exploratory personal comparisons; no causal claims, tests of significance or health score.
// All exposures precede the outcome date. No missing measurement is converted into zero.
import {assessmentResults,ASSESSMENTS} from "./physicalAssessments.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {dashboardNutrition} from "./nutritionDisplay.js";
import {workoutWindows,mergeExerciseWindows} from "./healthDashboardModel.js";
const finite=Number.isFinite,mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const median=a=>{const x=a.slice().sort((a,b)=>a-b);return x.length?(x[Math.floor((x.length-1)/2)]+x[Math.ceil((x.length-1)/2)])/2:null;};
const dayOK=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&finite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
export function shiftLifestyleDay(day,n){if(!dayOK(day))return null;const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
const publicRow=r=>r&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&!r.secret&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
const within=(v,lo,hi)=>typeof v==="number"&&finite(v)&&v>=lo&&v<=hi;
const conditions=s=>String(s||"").trim().toLowerCase().replace(/\s+/g," ");
export const LIFESTYLE_FACTORS=[
 {id:"nativeSleep",label:"Sleep · Health Connect",unit:"h",note:"Measured overnight sleep ending on each preceding day; no phone inactivity estimates."},
 {id:"googleSleep",label:"Sleep · Google Health",unit:"h",note:"Provider overnight duration; separate from Health Connect."},
 {id:"workout",label:"Recorded exercise",unit:"min",note:"Recorded workout minutes only. Unrecorded days are unknown, not rest days. Overlapping intervals counted once."},
 {id:"protein",label:"Logged protein",unit:"g",note:"Only days with protein values for every recorded meal/snack/drink and no equivalent-food estimates. The food diary may still be incomplete."},
 {id:"fiber",label:"Logged fibre",unit:"g",note:"Only days with fibre values for every recorded meal/snack/drink and no equivalent-food estimates. The food diary may still be incomplete."},
 {id:"kcal",label:"Logged energy",unit:"kcal",note:"Only days with energy values for every recorded meal/snack/drink and no equivalent-food estimates. The food diary may still be incomplete."},
 {id:"mood",label:"Overall-day mood",unit:"/5",note:"Overall-day self-rating only; morning and moment ratings are not pooled."},
 {id:"morning",label:"Morning mood",unit:"/5",note:"Morning self-rating only; separate from overall-day mood."}
];
export function lifestyleDaily({sleep={},google={},food=[],mood=[],workouts=[]}={}){
 const days={};const put=(day,key,v)=>{if(dayOK(day)&&finite(v))(days[day]??={})[key]=v;};
 for(const [day,segments] of Object.entries(sleep||{})){if(!dayOK(day)||!Array.isArray(segments))continue;const b=sleepBlocks({sleepSegments:segments},day).find(s=>s.kind==="sleep"&&!s.estimated);if(within(b?.mins,1,1440))put(day,"nativeSleep",b.mins/60);}
 for(const [day,row] of Object.entries(google||{}))if(within(row?.sleep?.minutes,1,1440))put(day,"googleSleep",row.sleep.minutes/60);
 const unique=new Map();for(const w of workouts||[]){if(!publicRow(w))continue;for(const x of workoutWindows([w],"cache")){if(x.end-x.start>48*3600000)continue;unique.set(x.start+":"+x.end,x);}}
 for(const w of mergeExerciseWindows([...unique.values()])){let d=new Date(w.start);d.setHours(0,0,0,0);while(+d<w.end){const next=new Date(d);next.setDate(next.getDate()+1);const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"),minutes=(Math.min(+next,w.end)-Math.max(+d,w.start))/60000;if(minutes>0)put(day,"workout",(days[day]?.workout||0)+minutes);d=next;}}
 const foodByDay=new Map();const ids=new Set();for(const r of food||[]){if(!r||!["meal","snack","drink","alcohol","caffeine"].includes(r.kind)||!dayOK(r.day)||typeof r.id!=="string"||ids.has(r.id))continue;ids.add(r.id);const a=foodByDay.get(r.day)||[];a.push(r);foodByDay.set(r.day,a);}
 for(const [day,rows] of foodByDay){if(rows.some(r=>!publicRow(r)))continue;const nutrients=dashboardNutrition(rows,day,true);for(const key of ["protein","fiber","kcal"]){const n=nutrients[key];if(n&&n.entries>0&&!n.partial&&!n.estimated&&finite(n.value))put(day,key,n.value);}}
 const ratings=new Map();for(const r of mood||[]){if(!publicRow(r)||!dayOK(r.day)||!["day","morning"].includes(r.kind)||!within(r.mood,1,5)||!Number.isInteger(r.mood))continue;const key=r.day+":"+r.kind;const prior=ratings.get(key);if(!prior||String(r.updatedAt||"")>String(prior.updatedAt||""))ratings.set(key,r);}
 for(const r of ratings.values())put(r.day,r.kind==="day"?"mood":"morning",r.mood);
 return days;
}
// Explicit outcome sources; never combine incompatible assessment protocols or scale sources.
export function lifestyleOutcomes({physical=[],body=[],vitals={},google={}}={}){
 const rows=[];for(const r of physical||[]){if(!dayOK(r?.date))continue;const t=ASSESSMENTS.find(a=>a.id===r.testId);if(!t)continue;for(const x of assessmentResults(r))rows.push({id:"test:"+t.id+":"+r.protocolVersion+":"+x.id,label:t.name+" · "+x.label,unit:x.unit,date:r.date,value:x.value,conditions:conditions(r.conditions),source:"Physical assessment",estimate:!!x.estimate,recordId:r.id});}
 for(const r of body||[]){if(!publicRow(r)||!dayOK(r.localTime?.slice(0,10)))continue;const source=typeof r.source==="string"&&r.source.trim()?r.source.trim():"Unspecified scale";for(const [key,label,unit] of [["weight","Weight","kg"],["fat","Body fat","%"],["muscleMass","Muscle mass","kg"]])if(within(r.values?.[key],0,500))rows.push({id:"body:"+key+":"+source,label:label+" · "+source,unit,date:r.localTime.slice(0,10),value:r.values[key],conditions:"",source,estimate:key!=="weight",recordId:r.id});}
 for(const [map,source,keys] of [[vitals,"Health Connect",[["restingHeartRate","Resting HR","bpm",20,260],["heartRateVariability","HRV","ms",0,500]]],[google,"Google Health",[["daily-resting-heart-rate","Resting HR","bpm",20,260],["daily-heart-rate-variability","HRV","ms",0,500]]]])for(const [date,r] of Object.entries(map||{})){if(!dayOK(date))continue;for(const [key,label,unit,lo,hi] of keys)if(within(r?.[key],lo,hi))rows.push({id:"vital:"+source+":"+key,label:label+" · "+source,unit,date,value:r[key],conditions:"",source,estimate:false});}
 return rows;
}
export function outcomeChoices(rows){return [...new Map((rows||[]).map(r=>[r.id,{id:r.id,label:r.label,unit:r.unit,estimate:r.estimate,source:r.source}])).values()].sort((a,b)=>a.label.localeCompare(b.label));}
function rank(values){const order=values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v),out=[];for(let i=0;i<order.length;){let j=i+1;while(j<order.length&&order[j].v===order[i].v)j++;for(let k=i;k<j;k++)out[order[k].i]=(i+1+j)/2;i=j;}return out;}
export function spearman(pairs){if(pairs.length<2)return null;const a=rank(pairs.map(p=>p.x)),b=rank(pairs.map(p=>p.y)),ma=mean(a),mb=mean(b),dx=a.map(v=>v-ma),dy=b.map(v=>v-mb),den=Math.sqrt(dx.reduce((s,v)=>s+v*v,0)*dy.reduce((s,v)=>s+v*v,0));return den?Math.max(-1,Math.min(1,dx.reduce((s,v,i)=>s+v*dy[i],0)/den)):null;}
export function precedingWindow(day,days,daily,factor){if(!dayOK(day)||![1,7].includes(days))return null;const dates=Array.from({length:days},(_,i)=>shiftLifestyleDay(day,i-days)),values=dates.map(d=>daily[d]?.[factor]);const observed=values.filter(finite);return {from:dates[0],to:dates.at(-1),observed:observed.length,required:days,value:observed.length===days?mean(observed):null};}
// One outcome per calendar day (median of same-condition replicates), non-overlapping exposure windows.
// Choose a single factor and outcome rather than searching/ranking many apparent correlations.
export function lifestylePairs(rows,daily,{outcome,factor,days=1,condition="",minimum=12}={}){
 const byDay=new Map(),selected=(rows||[]).filter(r=>r.id===outcome&&dayOK(r.date)&&finite(r.value)&&(!condition||r.conditions===condition));
 for(const r of selected){const list=byDay.get(r.date)||[];list.push(r);byDay.set(r.date,list);}
 let missing=0,mixed=0,overlap=0,last=null;const pairs=[];
 for(const [date,list] of [...byDay].sort(([a],[b])=>a.localeCompare(b))){if(new Set(list.map(r=>r.conditions)).size>1){mixed++;continue;}const window=precedingWindow(date,days,daily,factor);if(!window||!finite(window.value)){missing++;continue;}if(last&&window.from<=last){overlap++;continue;}pairs.push({date,x:window.value,y:median(list.map(r=>r.value)),from:window.from,to:window.to,n:list.length});last=window.to;}
 const n=pairs.length;return {pairs,n,availableDays:byDay.size,missing,mixed,overlap,rho:n>=minimum?spearman(pairs):null,minimum};
}
