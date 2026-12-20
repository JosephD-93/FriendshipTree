// Google Health v4, read-only activity/fitness scope.
import {dayKey,swimTimeline} from "./swimmingJournal.js";
import {shiftDay} from "./googleHealth.js";
const root="https://health.googleapis.com/v4/users/me/dataTypes/",num=v=>v!==null&&v!==undefined&&String(v).trim()&&Number.isFinite(Number(v))?Number(v):null;
const positive=v=>Number.isFinite(v)&&v>0,stamp=v=>Date.parse(v);
const poolTypes=new Set(["SWIMMING","SWIMMING_POOL"]),strokeNames={FREESTYLE:"Freestyle",BACKSTROKE:"Backstroke",BREASTSTROKE:"Breaststroke",BUTTERFLY:"Butterfly"};
export async function readGoogleSwimPoints(http,token,type,day,to=shiftDay(day,1)){
 if(!["exercise","swim-lengths-data"].includes(type)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+"T00:00:00Z"))||!/^\d{4}-\d{2}-\d{2}$/.test(to)||!(to>day)||Date.parse(to)-Date.parse(day)>31*86400000)throw Error("Invalid swimming query");
 const field=type==="exercise"?"exercise.interval.civil_start_time":"swim_lengths_data.interval.civil_start_time";
 const params={filter:field+' >= "'+day+'" AND '+field+' < "'+to+'"',pageSize:type==="exercise"?"25":"100"};
 const rows=[],seen=new Set();let pageToken;
 do{const r=await http.get({url:root+type+"/dataPoints:reconcile",params:{...params,...(pageToken?{pageToken}:{})},headers:{Authorization:"Bearer "+token,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});if(r.status!==200)throw Object.assign(Error("Google Health "+type+" unavailable ("+r.status+")"),{status:r.status});const b=typeof r.data==="string"?JSON.parse(r.data):r.data;if(!b||typeof b!=="object"||Array.isArray(b)||b.error||b.dataPoints!=null&&!Array.isArray(b.dataPoints))throw Error("Invalid swimming response");rows.push(...(b.dataPoints||[]));if(rows.length>5000)throw Error("Swimming response exceeds safe limit");pageToken=b.nextPageToken;if(pageToken){if(seen.has(pageToken)||seen.size>=100)throw Error("Incomplete swimming history");seen.add(pageToken);}}while(pageToken);
 return rows;
}
// Pauses are paired only when the provider explicitly records both endpoints.
// An unclassified interval between lengths is NOT automatically a rest.
function recordedRests(events,start,end){let pause=null;const rows=[];for(const e of (Array.isArray(events)?events:[]).slice().sort((a,b)=>stamp(a.eventTime)-stamp(b.eventTime))){const t=stamp(e.eventTime);if(!Number.isFinite(t)||t<start||t>end)continue;if(["PAUSE","AUTO_PAUSE"].includes(e.exerciseEventType)){if(pause===null)pause=t;}else if(["RESUME","AUTO_RESUME"].includes(e.exerciseEventType)){if(pause!==null&&t>pause)rows.push({start:pause,end:t});pause=null;}else if(e.exerciseEventType==="STOP")pause=null;}return rows;}
export function normalizeGoogleSwims(exercises,lengths,day){
 const sessions=[],seen=new Set();
 for(const p of exercises||[]){const e=p?.exercise;if(!poolTypes.has(e?.exerciseType))continue;const startMs=stamp(e.interval?.startTime),endMs=stamp(e.interval?.endTime);if(!Number.isFinite(startMs)||!(endMs>startMs)||endMs-startMs>8*3600000||dayKey(new Date(startMs))!==day)continue;
 const key=startMs+":"+endMs;if(seen.has(key))continue;seen.add(key);
 const pool=num(e.exerciseMetadata?.poolLengthMillimeters),distance=num(e.metricsSummary?.distanceMillimeters),count=num(e.metricsSummary?.totalSwimLengths),active=typeof e.activeDuration==="string"&&/^\d+(\.\d+)?s$/.test(e.activeDuration)?num(e.activeDuration.slice(0,-1)):null;
 const poolLength=positive(pool)&&pool>=5000&&pool<=100000?pool/1000:null;
 const swimLengths=[];const intervals=new Map();let ambiguous=false;
 for(const item of lengths||[]){const l=item?.swimLengthsData,a=stamp(l?.interval?.startTime),b=stamp(l?.interval?.endTime);if(!Number.isFinite(a)||!(b>a)||a<startMs||b>endMs)continue;
 // Never attach a length shared by two overlapping sessions.
 if((exercises||[]).filter(x=>poolTypes.has(x?.exercise?.exerciseType)&&stamp(x.exercise.interval?.startTime)<=a&&stamp(x.exercise.interval?.endTime)>=b).length!==1){ambiguous=true;continue;}
 const strokes=num(l.strokeCount),row={start:a,end:b,distanceMeters:poolLength,stroke:strokeNames[l.swimStrokeType]||null,strokes:Number.isSafeInteger(strokes)&&strokes>=0?strokes:null},id=a+":"+b,prior=intervals.get(id);if(prior&&JSON.stringify(prior)!==JSON.stringify(row)){ambiguous=true;continue;}intervals.set(id,row);}
 swimLengths.push(...[...intervals.values()].sort((a,b)=>a.start-b.start));
 const swimRests=recordedRests(e.exerciseEvents,startMs,endMs);
 const result={id:"google-swim:"+key,startMs,endMs,poolLength,distanceMeters:positive(distance)?distance/1000:null,lengthCount:Number.isSafeInteger(count)&&count>0?count:null,activeSeconds:positive(active)&&active<=(endMs-startMs)/1000?active:null,swimLengths,swimRests};
 if(ambiguous||swimLengths.length&& !swimTimeline(result)){result.swimLengths=[];result.swimRests=[];}
 sessions.push(result);
 }
 return sessions.sort((a,b)=>a.startMs-b.startMs);
}
export async function readGoogleSwimDay(http,token,day){
 const results=await Promise.allSettled(["exercise","swim-lengths-data"].map(t=>readGoogleSwimPoints(http,token,t,day)));
 if(results.some(r=>r.status==="rejected"&&r.reason?.status===401))throw Object.assign(Error("Google Health token expired"),{status:401});
 if(results[0].status==="rejected")throw results[0].reason;
 const lengthsAvailable=results[1].status==="fulfilled";
 return {swims:normalizeGoogleSwims(results[0].value,lengthsAvailable?results[1].value:[],day),lengthsAvailable};
}
export function matchGoogleSwim(w,rows){if(!w||!Array.isArray(rows))return null;const matches=rows.filter(r=>{const overlap=Math.max(0,Math.min(w.endMs,r.endMs)-Math.max(w.startMs,r.startMs));return overlap/(w.endMs-w.startMs)>=.7&&overlap/(r.endMs-r.startMs)>=.7;});return matches.length===1?matches[0]:null;}
export function mergeGoogleSwims(old=[],incoming=[]){const next=new Map(old.map(r=>[r.id,r]));for(const r of incoming){const prior=next.get(r.id);next.set(r.id,prior?{...r,poolLength:r.poolLength??prior.poolLength,distanceMeters:r.distanceMeters??prior.distanceMeters,lengthCount:r.lengthCount??prior.lengthCount,activeSeconds:r.activeSeconds??prior.activeSeconds,swimLengths:r.swimLengths.length?r.swimLengths:prior.swimLengths,swimRests:r.swimLengths.length?r.swimRests:prior.swimRests}:r);}return [...next.values()].sort((a,b)=>a.startMs-b.startMs);}
export function enrichGoogleSwim(w,r){return r?{...w,startMs:r.startMs,endMs:r.endMs,calendarOnly:false,recorded:true,approximateEnd:false,distanceMeters:r.distanceMeters??w.distanceMeters,poolLength:r.poolLength,lengthCount:r.lengthCount,activeSeconds:r.activeSeconds,swimLengths:r.swimLengths,swimRests:r.swimRests,googleSwim:true}:w;}

export async function readGoogleSwimRange(http,token,from,to){const results=await Promise.allSettled(["exercise","swim-lengths-data"].map(t=>readGoogleSwimPoints(http,token,t,from,to)));if(results.some(r=>r.status==="rejected"&&r.reason?.status===401))throw Object.assign(Error("Google Health token expired"),{status:401});if(results[0].status==="rejected")throw results[0].reason;const lengthsAvailable=results[1].status==="fulfilled",days={};for(let day=from;day<to;day=shiftDay(day,1)){days[day]=normalizeGoogleSwims(results[0].value,lengthsAvailable?results[1].value:[],day);}return {days,lengthsAvailable};}
