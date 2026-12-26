import {travelDayBoundary,zonedParts,zoneAt,travelGridDay,travelZoneChanges,itineraryDayCards} from "./travelTimeModel.js";
const MIN=60000,HOUR=60*MIN,DAY=24*HOUR;
export const HOME_ZONE="Europe/London";
export const CLOCK_MODE_KEY="ft_travel_clock_mode_v1";
const dateMinute=p=>Number(p.time.slice(0,2))*60+Number(p.time.slice(3));
const nextDay=day=>new Date(Date.parse(day+"T00:00:00Z")+DAY).toISOString().slice(0,10);
function changesFor(rows){
 return travelZoneChanges(rows);
}
// Partition an interval at any DST offset changes so every piece has a linear
// mapping between elapsed UTC minutes and civil minutes in its recorded zone.
function splitOffsets(a,b,zone){
 const result=[];let start=a,offset=zonedParts(a,zone).offset;
 for(let t=Math.min(a+HOUR,b);t<=b;){
  const observed=zonedParts(Math.min(t,b-1000),zone).offset;
  if(observed!==offset){
   let lo=Math.max(start,t-HOUR),hi=Math.min(t,b-1000);
   while(hi-lo>1000){const mid=Math.floor((lo+hi)/2000)*1000;if(zonedParts(mid,zone).offset===offset)lo=mid;else hi=mid;}
   result.push({a:start,b:hi,zone,offset});start=hi;offset=observed;
  }
  if(t===b)break;t=Math.min(t+HOUR,b);
 }
 if(start<b)result.push({a:start,b,zone,offset});
 return result;
}
export function historicalTravelDay(rows,day,home=HOME_ZONE){
 const midnight=Date.parse(day+"T00:00:00Z"),next=nextDay(day),changes=changesFor(rows);
 const homeGrid=()=>travelGridDay(rows,day,home);
 if(!changes.length||day<zonedParts(changes[0].ms,changes[0].zone).day){const grid=homeGrid();if(!grid.itinerary.length&&!grid.flights.length)return null;}
 const lo=midnight-36*HOUR,hi=midnight+60*HOUR;
 const bounds=[lo,...new Set(changes.filter(c=>c.ms>lo&&c.ms<hi).map(c=>c.ms)),hi];
 const parts=[];
 for(let i=0;i<bounds.length-1;i++){
  const zone=zoneAt(rows,bounds[i],home);
  const a=Math.max(bounds[i],travelDayBoundary(day,zone)),b=Math.min(bounds[i+1],travelDayBoundary(next,zone));
  if(a<b)parts.push(...splitOffsets(a,b,zone));
 }
 // Crossing the international date line may skip or revisit a civil date in
 // disjoint intervals. Use an explicitly marked stable home-time fallback,
 // rather than pretend a single continuous local day exists.
 if(!parts.length||parts.some((p,i)=>i&&p.a!==parts[i-1].b)){
  return {fallback:true,reason:parts.length?"Repeated date in disjoint intervals":"Date skipped by time-zone change",...travelGridDay(rows,day,home)};
 }
 const startMs=parts[0].a,endMs=parts.at(-1).b,length=(endMs-startMs)/MIN;
 const segments=parts.map(p=>({...p,start:(p.a-startMs)/MIN,end:(p.b-startMs)/MIN,wallStart:(p.a+p.offset*MIN-midnight)/MIN,wallEnd:(p.b+p.offset*MIN-midnight)/MIN}));
 const segmentAt=m=>segments.find(p=>m>=p.start&&m<p.end)||segments.at(-1);
 const stampAt=m=>{const ms=startMs+m*MIN;return zonedParts(ms,zoneAt(rows,ms,home))};
 const wallAt=m=>Math.max(0,Math.min(1440,segmentAt(m).wallStart+m-segmentAt(m).start));
 function civilCandidates(m){
  if(m===1440)return [length];
  return segments.filter(p=>m>=p.wallStart&&m<p.wallEnd).map(p=>p.start+m-p.wallStart);
 }
 function elapsedForCivil(m){
  const matches=civilCandidates(m);if(matches.length)return matches[0];
  // Legacy entries in skipped clock ranges remain visible at the transition,
  // not silently assigned invented timestamps. Original storage is unchanged.
  const next=segments.find(p=>p.wallStart>m);return next?.start??length;
 }
 const marks=[];
 for(const p of segments){
  for(let w=Math.ceil(p.wallStart/60)*60;w<p.wallEnd;w+=60){
   const elapsed=p.start+w-p.wallStart;
   marks.push({elapsed,stamp:stampAt(elapsed),wall:w});
  }
 }
 const transitions=segments.slice(1).filter((p,i)=>p.zone!==segments[i].zone||p.offset!==segments[i].offset).map(p=>({minute:p.start,stamp:stampAt(p.start),zone:p.zone}));
 const flights=rows.filter(r=>r.type==="flight"&&r.startMs<endMs&&r.endMs>startMs).map(r=>{
  const a=Math.max(startMs,r.startMs),b=Math.min(endMs,r.endMs),start=(a-startMs)/MIN,end=(b-startMs)/MIN;
  return {id:r.id+":"+day,kind:"flight",flight:r,start,end,elapsed:end-start,continuesFrom:r.startMs<a,continuesTo:r.endMs>b,title:r.origin+" → "+r.destination,detail:r.number};
 });
 const itinerary=itineraryDayCards(rows,day,startMs,endMs,ms=>(ms-startMs)/MIN);
 const ambiguous=segments.some((p,i)=>i&&p.wallStart!==segments[i-1].wallEnd)||segments[0].wallStart!==0||segments.at(-1).wallEnd!==1440;
 return {fallback:false,active:true,regular:!ambiguous,ambiguous,zone:home,startMs,endMs,length,segments,flights,itinerary,changes:transitions,marks,stampAt,wallAt,civilCandidates,elapsedForCivil,elapsedAt:ms=>(ms-startMs)/MIN};
}
export function travelClockMode(storage=localStorage){try{const value=storage.getItem(CLOCK_MODE_KEY);return ["local","home","dual"].includes(value)?value:"local"}catch{return "local"}}
export function travelLabel(mark,axis,mode,home=HOME_ZONE){
 const local=mark.stamp,reference=zonedParts(axis.startMs+mark.elapsed*MIN,home);
 return {primary:mode==="home"?reference:local,secondary:mode==="dual"?reference:null};
}

/** One visual projection for every lane; only the measured sleep interval folds.
 * Flight windows and zone transitions are protected so their visual duration
 * and change markers never disappear inside a compressed sleep block.
 */
export function travelSleepProjection(axis,sleep,expanded=false,scale=52/60){
 const start=sleep?.start,end=sleep?.end;
 const valid=Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end<=axis.length&&end>start;
 const protectedInterval=valid&&([...(axis.flights||[]),...(axis.itinerary||[]).filter(c=>c.itinerary.type==="train")].some(f=>f.start<end&&f.end>start)||(axis.changes||[]).some(c=>c.minute>start&&c.minute<end));
 const canFold=valid&&end-start>60&&!protectedInterval;
 const folded=canFold&&!expanded,ratio=folded?60/(end-start):1;
 const atElapsed=m=>(m-(folded?Math.max(0,Math.min(end-start,m-start))*(1-ratio):0))*scale;
 const inverseElapsed=y=>{const v=y/scale;if(!folded||v<=start)return v;if(v<start+60)return start+(v-start)/ratio;return v+end-start-60;};
 const insideElapsed=m=>folded&&m>=start&&m<end;
 const at=m=>atElapsed(axis.elapsedForCivil(m));
 return {canFold,folded,protectedInterval,atElapsed,inverseElapsed,insideElapsed,at,inverse:y=>axis.wallAt(inverseElapsed(y)),inside:m=>insideElapsed(axis.elapsedForCivil(m)),span:(a,b)=>Math.max(0,at(b)-at(a)),height:atElapsed(axis.length),cut:0,sleepTop:valid?atElapsed(start):null,sleepHeight:valid?atElapsed(end)-atElapsed(start):null};
}
