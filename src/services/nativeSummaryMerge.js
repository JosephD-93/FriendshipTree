// Reconcile Health Connect summary observations without summing overlapping
// device aggregates. Related measurements travel together; timestamps are
// snapshot fetch times, not evidence of measurement accuracy.
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const groups=[["sleep","sleepStages","sleepSegments","sleepBedtime","sleepWaketime","sleepQualityPct","sleepEfficiencyPct","sleepHistory"],["steps","stepsHistory"],["distance","distanceHistory"],["calories","caloriesHistory"],["flights","flightsHistory"],["restingHeartRate","restingHRHistory"],["heartRate","heartRateHistory"],["workouts"]];
const safe=k=>!["__proto__","constructor","prototype"].includes(k);
const read=(v,k)=>v&&Object.hasOwn(v,k)?v[k]:undefined;
export function reconcileNativeSummary(conflict,{equal,choices={}}){
 const {id,base,local,remote}=conflict;
 if(!local||!remote||!obj(local.value)||!obj(remote.value)||base&&!obj(base.value))return {ok:false,conflicts:[conflict]};
 const l=local.value,r=remote.value,b=base?.value||{},conflicts=[],merged={};
 const dates=[l.lastFetched,r.lastFetched];
 if(dates.some(d=>typeof d!=="string"||!Number.isFinite(Date.parse(d))))throw Error("Health summary fetch timestamp is invalid");
 const keys=[...new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])].filter(k=>k!=="lastFetched");
 if(keys.some(k=>!safe(k)))throw Error("Invalid health summary key");
 const known=new Set(groups.flat()),fields=[...groups,...keys.filter(k=>!known.has(k)).map(k=>[k])];
 const pick=(source,group)=>Object.fromEntries(group.filter(k=>read(source,k)!==undefined).map(k=>[k,source[k]]));
 for(const group of fields){
  const x=pick(l,group),y=pick(r,group),old=pick(b,group);
  let value;
  if(equal(x,y))value=x;
  else if(!Object.keys(x).length)value=y;
  else if(!Object.keys(y).length)value=x;
  else if(equal(x,old))value=y;
  else if(equal(y,old))value=x;
  else{
   const key=JSON.stringify([id,group[0]]),choice=read(choices,key);
   if(choice==="local")value=x;
   else if(choice==="remote")value=y;
   else {conflicts.push({id:key,path:[id,group[0]],local:x,remote:y,base:old});continue;}
  }
  Object.assign(merged,value);
 }
 if(conflicts.length)return {ok:false,conflicts};
 return {ok:true,record:{id,value:{...merged,lastFetched:dates.sort((a,b)=>Date.parse(b)-Date.parse(a))[0]}}};
}
export function healthConflictLabel(path){return path[0]+" · "+({sleep:"Sleep and stages",steps:"Steps and history",distance:"Distance and history",calories:"Calories and history",flights:"Flights climbed",restingHeartRate:"Resting heart rate",heartRate:"Heart rate",workouts:"Workouts",hrv:"Heart rate variability"}[path[1]]||path[1]);}
