// Read-only Google Health v4. No credentials or health data are persisted here.
const root="https://health.googleapis.com/v4/users/me/dataTypes/";
export const dailyTypes={
 "daily-resting-heart-rate":["dailyRestingHeartRate","beatsPerMinute"],
 "daily-heart-rate-variability":["dailyHeartRateVariability","averageHeartRateVariabilityMilliseconds"],
 "daily-oxygen-saturation":["dailyOxygenSaturation","averagePercentage"],
 "daily-respiratory-rate":["dailyRespiratoryRate","breathsPerMinute"],
 "daily-sleep-temperature-derivations":["dailySleepTemperatureDerivations",null]
};
const number=v=>typeof v==="number"||typeof v==="string"&&v.trim()!==""?Number.isFinite(+v)?+v:null:null;
export function shiftDay(day,delta){const d=new Date(day+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}
export function googleHealthQuery(type,from,to,pageToken){
 if(type!=="sleep"&&!Object.hasOwn(dailyTypes,type))throw Error("Unsupported Google Health data type");
 if(![from,to].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d))||from>=to)throw Error("Invalid date range");
 const field=type==="sleep"?"sleep.interval.civil_end_time":type.replaceAll("-","_")+".date";
 const params={filter:field+' >= "'+from+'" AND '+field+' < "'+to+'"',pageSize:type==="sleep"?"25":"100"};
 if(pageToken)params.pageToken=pageToken;
 return {url:root+type+"/dataPoints:reconcile",params};
}
export async function readGooglePoints(http,token,type,from,to){
 let pageToken,points=[];const seen=new Set();
 do{
  const query=googleHealthQuery(type,from,to,pageToken);
  const response=await http.get({...query,headers:{Authorization:"Bearer "+token,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});
  if(response.status!==200)throw Object.assign(Error("Google Health request failed ("+response.status+")"),{status:response.status});
  const body=typeof response.data==="string"?JSON.parse(response.data):response.data;
  if(!body||typeof body!=="object"||Array.isArray(body)||body.error)throw Error("Invalid Google Health response");
  if(body.dataPoints!=null&&!Array.isArray(body.dataPoints))throw Error("Invalid Google Health data points");
  points.push(...(body.dataPoints||[]));pageToken=body.nextPageToken;
  if(pageToken){if(seen.has(pageToken)||seen.size>=100)throw Error("Google Health pagination incomplete");seen.add(pageToken);}
 }while(pageToken);
 return points;
}
export function googleSleepSummary(points){
 const sessions=(points||[]).map(p=>p.sleep).filter(s=>s&&Date.parse(s.interval?.endTime)>Date.parse(s.interval?.startTime));
 // The API has reconciled duplicate sessions; do not add overlapping local sleep.
 const main=sessions.find(s=>s.metadata?.mainSleep===true);
 const summary=main?.summary||{};
 return {main:main||null,minutes:number(summary.minutesAsleep),awake:number(summary.minutesAwake),
  stages:Object.fromEntries((summary.stagesSummary||[]).map(s=>[s.type,number(s.minutes)])),
  otherSessions:sessions.filter(s=>s!==main).length};
}
const dateKey=d=>d?.year&&d?.month&&d?.day?[d.year,String(d.month).padStart(2,"0"),String(d.day).padStart(2,"0")].join("-"):null;
export function googleDailyValue(type,points,day){
 const [key,field]=dailyTypes[type];const matches=(points||[]).map(p=>p[key]).filter(p=>p&&dateKey(p.date)===day);
 if(matches.length!==1)return null;
 const p=matches[0];
 if(field)return number(p[field]);
 const a=number(p.nightlyTemperatureCelsius),b=number(p.baselineTemperatureCelsius);
 return a===null||b===null?null:a-b;
}
export async function readGoogleHealthDay(http,token,day){
 const to=shiftDay(day,1),types=["sleep",...Object.keys(dailyTypes)];
 const results=await Promise.allSettled(types.map(type=>readGooglePoints(http,token,type,day,to)));
 if(results.every(r=>r.status==="rejected"))throw results[0].reason;
 const values={},failed=[];let sleep=null;
 results.forEach((r,i)=>{const type=types[i];if(r.status==="rejected"){failed.push(type);return;}if(type==="sleep")sleep=googleSleepSummary(r.value);else values[type]=googleDailyValue(type,r.value,day);});
 return {sleep,values,failed};
}

export const healthTypes=["sleep",...Object.keys(dailyTypes)];
export function sleepEndDay(session){
 const i=session?.interval;
 const civil=dateKey(i?.civilEndTime?.date);
 if(civil)return civil;
 const end=Date.parse(i?.endTime),offset=typeof i?.endUtcOffset==="string"&&/^-?\d+(\.\d+)?s$/.test(i.endUtcOffset)?Number(i.endUtcOffset.slice(0,-1)):null;
 return Number.isFinite(end)&&offset!==null?new Date(end+offset*1000).toISOString().slice(0,10):null;
}
export function summarizeGoogleSleep(points){
 const result=googleSleepSummary(points),main=result.main;
 const naps=points.map(p=>p.sleep).filter(s=>s?.metadata?.nap===true&&s!==main&&Date.parse(s.interval?.endTime)>Date.parse(s.interval?.startTime));
 const napValues=naps.map(s=>number(s.summary?.minutesAsleep));
 return {minutes:result.minutes,awake:result.awake,stages:result.stages,segments:(main?.stages||[]).filter(s=>Date.parse(s.endTime)>Date.parse(s.startTime)).map(s=>({start:s.startTime,end:s.endTime,state:String(s.type||'unknown').toLowerCase()})),start:main?.interval?.startTime||null,end:main?.interval?.endTime||null,awakeningSegments:number(main?.summary?.stagesSummary?.find(s=>s.type==="AWAKE")?.count),napMinutes:naps.length&&napValues.every(v=>v!==null)?napValues.reduce((a,b)=>a+b,0):null,napCount:naps.length,sessionCount:result.otherSessions+(main?1:0)};
}
// One paginated request stream per type, not one network call per day.
export async function readGoogleHealthRange(http,token,from,to){
 const results=await Promise.allSettled(healthTypes.map(type=>readGooglePoints(http,token,type,from,to)));
 if(results.some(r=>r.status==="rejected"&&r.reason?.status===401))throw Object.assign(Error("Google Health token expired"),{status:401});
 const failed={},days={};
 results.forEach((r,i)=>{if(r.status==="rejected")failed[healthTypes[i]]=r.reason?.status||"unavailable";});
 if(results.every(r=>r.status==="rejected"))throw Error("No Google Health data types could be read: "+Object.entries(failed).map(([k,v])=>k+" ("+v+")").join(", "));
 for(let day=from;day<to;day=shiftDay(day,1)){
  const row={};
  results.forEach((r,i)=>{
   if(r.status!=="fulfilled")return;
   const type=healthTypes[i];
   if(type==="sleep"){const p=r.value.filter(p=>sleepEndDay(p.sleep)===day);row.sleep=p.length?summarizeGoogleSleep(p):null;}
   else{
    row[type]=googleDailyValue(type,r.value,day);
    if(type==="daily-heart-rate-variability"){
     const matches=r.value.map(p=>p.dailyHeartRateVariability).filter(p=>dateKey(p?.date)===day);
     row.nonRemHeartRate=matches.length===1?number(matches[0].nonRemHeartRateBeatsPerMinute):null;
     row.deepSleepHrv=matches.length===1?number(matches[0].deepSleepRootMeanSquareOfSuccessiveDifferencesMilliseconds):null;
    }
   }
  });
  days[day]=row;
 }
 return {days,failed};
}
export function mergeGoogleHistory(old={},incoming={}){
 const next={...old};
 for(const [day,row] of Object.entries(incoming)){
  const merged={...old[day]};
  for(const [field,value] of Object.entries(row)){
   // An empty provider response is not evidence of deletion. Keep a known
   // observation, including a legitimate numerical zero.
   if(value!==null&&value!==undefined||merged[field]==null)merged[field]=value;
  }
  next[day]=merged;
 }
 return next;
}
export function googleBaseline(days,day,key,period=30){
 const start=shiftDay(day,-period);
 const vals=Object.entries(days).filter(([d])=>d>=start&&d<day).map(([,r])=>key==="sleep"?r.sleep?.minutes:r[key]).filter(Number.isFinite).sort((a,b)=>a-b);
 return {count:vals.length,median:vals.length?(vals[Math.floor((vals.length-1)/2)]+vals[Math.ceil((vals.length-1)/2)])/2:null};
}
