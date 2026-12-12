// Health Connect summaries contain cached aggregates, not independent samples.
// Never add aggregates, infer provenance from a fetch time, or discard a
// nonempty observation just because the other installation lacks permission.
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const groups=[["sleep","sleepStages","sleepSegments","sleepBedtime","sleepWaketime","sleepQualityPct","sleepEfficiencyPct"],["workouts"]];
const safe=k=>!["__proto__","constructor","prototype"].includes(k);
const read=(v,k)=>v&&Object.hasOwn(v,k)?v[k]:undefined;
const present=v=>v!==undefined&&v!==null&&(!Array.isArray(v)||v.length>0)&&(!obj(v)||Object.values(v).some(present));
const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"));
const historyKeys=new Set(["stepsHistory","sleepHistory","heartRateHistory","distanceHistory","caloriesHistory","flightsHistory","restingHRHistory"]);
const historyMap=rows=>{if(!present(rows))return new Map();if(!Array.isArray(rows))return null;const result=new Map();for(const row of rows){if(!obj(row)||!validDay(row.date)||result.has(row.date)||row.value!==null&&!Number.isFinite(row.value))return null;result.set(row.date,row);}return result;};
export function reconcileNativeSummary(conflict,{equal,choices={}}){
 const {id,base,local,remote}=conflict;
 if(!local||!remote||!obj(local.value)||!obj(remote.value)||base&&!obj(base.value))return {ok:false,conflicts:[conflict]};
 const l=local.value,r=remote.value,b=base?.value||{},conflicts=[],merged={};
 const dates=[l.lastFetched,r.lastFetched];
 if(dates.some(d=>typeof d!=="string"||!Number.isFinite(Date.parse(d))))throw Error("Health summary fetch timestamp is invalid");
 const keys=[...new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])].filter(k=>k!=="lastFetched");
 if(keys.some(k=>!safe(k)))throw Error("Invalid health summary key");
 const known=new Set(groups.flat()),fields=[...groups,...keys.filter(k=>!known.has(k)&&!historyKeys.has(k)).map(k=>[k])];
 const pick=(source,group)=>Object.fromEntries(group.filter(k=>present(read(source,k))).map(k=>[k,source[k]]));
 const choose=(path,x,y,old,has=present)=>{
  if(!has(x))return has(y)?y:old;
  if(equal(x,y))return x;
  if(!has(y))return x;
  if(equal(x,old))return y;
  if(equal(y,old))return x;
  const key=JSON.stringify(path),choice=read(choices,key);
  if(choice==="local")return x;
  if(choice==="remote")return y;
  conflicts.push({id:key,path,local:x,remote:y,base:old,localFetched:l.lastFetched,remoteFetched:r.lastFetched});return undefined;
 };
 for(const group of fields){
  const x=pick(l,group),y=pick(r,group),old=pick(b,group);
  // Fill complementary fields in a related group when no measured field
  // disagrees; do not combine inconsistent sleep sessions.
  const compatible=group.every(k=>!present(x[k])||!present(y[k])||equal(x[k],y[k]));
  const combined={...x,...y};
  // Never fill a changed sleep session with stages or times from the old one.
  const oldCompatible=group.every(k=>!present(old[k])||!present(combined[k])||equal(old[k],combined[k]));
  const value=compatible?(oldCompatible?{...old,...combined}:combined):choose([id,group[0]],x,y,old);
  if(value)Object.assign(merged,value);
 }
 for(const key of keys.filter(k=>historyKeys.has(k))){
  const x=historyMap(l[key]),y=historyMap(r[key]),old=historyMap(b[key]);
  // Unexpected legacy structures remain intact and require explicit review.
  if(!x||!y||!old){const value=choose([id,key],l[key],r[key],b[key]);if(value!==undefined)merged[key]=value;continue;}
  const rows=[];
  for(const day of [...new Set([...x.keys(),...y.keys(),...old.keys()])].sort()){
   const a=x.get(day),c=y.get(day),prior=old.get(day);
   // Older readers filled absent history buckets with zero. A zero cannot
   // establish a measured observation, so prefer a positive reading.
   const has=row=>obj(row)&&Number.isFinite(row.value)&&row.value>0;
   let value;
   if(!has(a)&&!has(c))value=has(prior)?prior:a??c??prior;
   else value=choose([id,key,day],a,c,prior,has);
   if(value!==undefined)rows.push(value);
  }
  merged[key]=rows;
 }
 if(conflicts.length)return {ok:false,conflicts};
 return {ok:true,record:{id,value:{...merged,lastFetched:dates.sort((a,b)=>Date.parse(b)-Date.parse(a))[0]}}};
}
const names={sleep:"Sleep",steps:"Steps",distance:"Distance",calories:"Calories",flights:"Flights climbed",restingHeartRate:"Resting heart rate",heartRate:"Heart rate",workouts:"Workouts",hrv:"Heart rate variability",stepsHistory:"Steps",sleepHistory:"Sleep",heartRateHistory:"Heart rate",distanceHistory:"Distance",caloriesHistory:"Calories",flightsHistory:"Flights climbed",restingHRHistory:"Resting heart rate"};
export function healthConflictLabel(path){return (names[path[1]]||path[1].replace(/([a-z])([A-Z])/g,"$1 $2"))+" · "+(path[2]||path[0])+(path[2]?" (daily history)":"");}
function numberText(value,key){
 if(!Number.isFinite(value))return "No measurement";
 if(key==="sleep"||key==="sleepHistory"){const n=Math.round(value);return Math.floor(n/60)+"h "+String(n%60).padStart(2,"0")+"m";}
 const units={steps:"steps",stepsHistory:"steps",distance:"km",distanceHistory:"km",calories:"kcal",caloriesHistory:"kcal",heartRate:"bpm",heartRateHistory:"bpm",restingHeartRate:"bpm",restingHRHistory:"bpm",hrv:"ms",flights:"flights",flightsHistory:"flights"};
 return value.toLocaleString("en-GB")+(units[key]?" "+units[key]:"");
}
export function healthConflictSummary(path,value){
 const key=path[1];if(!present(value))return ["No measurement"];
 if(path[2]&&obj(value))return [numberText(value.value,key)];
 if(key==="sleep"&&obj(value)){
  const lines=[numberText(value.sleep,key)];
  if(obj(value.sleepStages)&&Object.values(value.sleepStages).some(v=>Number.isFinite(v)&&v>0)){
   for(const k of ["deep","light","rem","awake"])if(Number.isFinite(value.sleepStages[k]))lines.push(k.toUpperCase()+" · "+value.sleepStages[k]+" min");
  }else lines.push("Sleep stages unavailable");
  if(value.sleepBedtime)lines.push("Bedtime: "+String(value.sleepBedtime));
  if(value.sleepWaketime)lines.push("Wake time: "+String(value.sleepWaketime));
  return lines;
 }
 if(key==="workouts"&&obj(value)&&Array.isArray(value.workouts))return [value.workouts.length+" workouts",...value.workouts.map(w=>String(w.type||"Workout")+" · "+numberText(w.duration,"")+" min")];
 if(obj(value)&&Object.hasOwn(value,key)&&typeof value[key]==="number")return [numberText(value[key],key)];
 if(typeof value==="number")return [numberText(value,key)];
 // Human-readable fallback for less common or older fields.
 const lines=[];
 const visit=(v,label)=>{if(v===null||v===undefined){lines.push(label+": unavailable");return;}if(Array.isArray(v)){if(!v.length)lines.push(label+": none");else v.forEach((item,i)=>visit(item,label+" "+(i+1)));return;}if(obj(v)){for(const [k,x] of Object.entries(v))visit(x,label+" "+(names[k]||k.replace(/([a-z])([A-Z])/g,"$1 $2")));return;}lines.push(label+": "+String(v));};
 visit(value,names[key]||key);return lines;
}
