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
  if(response.status!==200)throw Error("Google Health request failed ("+response.status+"). Check API activation and permissions.");
  const body=typeof response.data==="string"?JSON.parse(response.data):response.data;
  if(!body||typeof body!=="object"||Array.isArray(body)||body.error)throw Error("Invalid Google Health response");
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
