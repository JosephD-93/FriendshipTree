const asleep=new Set(["asleep","sleeping","light","deep","rem"]),specific=new Set(["light","deep","rem","awake","inbed"]);
export function summarizeSleepSegments(segments){
 const points=[...new Set(segments.flatMap(s=>[s.start,s.end]))].sort((a,b)=>a-b),timeline=[],minutes={light:0,deep:0,rem:0,awake:0,asleep:0,inbed:0,unknown:0};
 for(let i=1;i<points.length;i++){const start=points[i-1],end=points[i],active=segments.filter(s=>s.start<end&&s.end>start),states=new Set(active.map(s=>s.state)),explicit=[...states].filter(s=>specific.has(s)&&s!=="inbed");
  const state=explicit.length===1?explicit[0]:explicit.length>1?"unknown":states.has("asleep")||states.has("sleeping")?"asleep":states.has("inbed")?"inbed":"unknown";
  minutes[state]+=(end-start)/60000;const last=timeline.at(-1);if(last?.state===state&&last.end===start)last.end=end;else timeline.push({start,end,state});
 }
 const total=minutes.light+minutes.deep+minutes.rem+minutes.asleep,classified=minutes.light+minutes.deep+minutes.rem,first=timeline.find(s=>asleep.has(s.state)),last=timeline.findLast(s=>asleep.has(s.state));
 const internal=timeline.filter(s=>first&&last&&s.start>=first.end&&s.end<=last.start),awake=internal.filter(s=>s.state==="awake"),span=points.length?(points.at(-1)-points[0])/60000:0;
 const stageData=classified>0,coverage=span?Math.max(0,1-minutes.unknown/span):0,stagesComplete=total>0&&classified/total>=.8&&coverage>=.8;
 return {minutes,total,classified,stageData,stagesComplete,coverage,timeline,span,efficiency:span&&stageData&&coverage>=.95?100*total/span:null,interruptions:stageData&&coverage>=.95?awake.filter(s=>s.end-s.start>=300000).length:null,awakeAfterSleep:stageData&&coverage>=.95?awake.reduce((n,s)=>n+(s.end-s.start)/60000,0):null};
}
const q=(sorted,p)=>{const i=(sorted.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo)};
export function personalRange(values){const valid=values.filter(v=>typeof v==="number"&&Number.isFinite(v)).sort((a,b)=>a-b);return {count:valid.length,median:valid.length?q(valid,.5):null,low:valid.length>=7?q(valid,.1):null,high:valid.length>=7?q(valid,.9):null};}
export const VITAL_TYPES=[["heartRate","Heart rate","bpm"],["heartRateVariability","HRV (RMSSD)","ms"],["respiratoryRate","Breathing rate","/min"],["oxygenSaturation","Blood oxygen","%"]];
const units={heartRate:["bpm"],heartRateVariability:["millisecond","ms"],respiratoryRate:["bpm","count","/min"],oxygenSaturation:["percent","%"]};
export function summarizeVitals(type,samples,start,end){
 const bySource=new Map();
 for(const s of samples||[]){const t=Date.parse(s.startDate||s.start),finish=Date.parse(s.endDate||s.end||s.startDate||s.start),value=s.value,source=s.sourceId||s.sourceName||"Unknown source";if(!Number.isFinite(t)||t<start||t>=end||!Number.isFinite(finish)||finish>end||finish<t||typeof value!=="number"||!Number.isFinite(value)||value<=0||!units[type]?.includes(s.unit)||type==="oxygenSaturation"&&value>100)continue;
 const group=bySource.get(source)||new Map();group.set(t+":"+finish+":"+value,value);bySource.set(source,group);
 }
 const groups=[...bySource].sort((a,b)=>b[1].size-a[1].size);if(!groups.length)return null;
 const [source,group]=groups[0],values=[...group.values()];return {source,count:values.length,value:values.reduce((n,v)=>n+v,0)/values.length,min:Math.min(...values),max:Math.max(...values)};
}
export const VITAL_ARCHIVE_KEY="ft_sleep_vitals_v1";
export function readVitalArchive(storage){try{return JSON.parse(storage.getItem(VITAL_ARCHIVE_KEY)||"{}")||{}}catch{return {}}}
export function rememberVitals(storage,day,session,values){const archive=readVitalArchive(storage),key=session.bedtime+"|"+session.waketime,old=archive[day],metrics=old?.key===key?{...old.metrics,...values}:values;archive[day]={key,metrics};storage.setItem(VITAL_ARCHIVE_KEY,JSON.stringify(archive));return archive;}
