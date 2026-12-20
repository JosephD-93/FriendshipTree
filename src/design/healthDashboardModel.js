import {exerciseTimeHistogram} from "./heartZones.js";
// Display settings and conservative, descriptive health statistics.
export const HEALTH_PREF_KEY="ft_health_display_v1";
export const GROUPS=[
 ["Sleep timing",[["duration","Time asleep",true],["timing","Sleep start / end",true],["efficiency","Sleep efficiency",true],["awake","Overnight awake time",true],["naps","Naps",true],["usual","Personal sleep comparison",true]]],
 ["Sleep architecture",[["stages","Stage timeline",true],["cycles","Cycle comparison",false],["cycleCount","Completed cycles",false],["cycleMedian","Median cycle length",false],["cycleCV","Cycle variability",false],["deepLatency","First deep sleep",false],["remLatency","First REM",false],["stageTotals","Stage durations",true],["transitions","Stage transitions",false]]],
 ["Heart and recovery",[["ranges","Heart rate by context",true],["resting","Resting heart rate",true],["hrv","Heart rate variability",true],["hrr","Heart rate recovery",true],["recovery","Recovery estimate",true],["extremes","Absolute minimum / maximum",false],["sleepHR","Mean sleeping heart rate",false],["nonRem","Non-REM heart rate",false],["resp","Respiratory rate",false],["oxygen","Oxygen saturation",false],["temperature","Sleep temperature deviation",false]]]];
export const recommended=Object.fromEntries(GROUPS.flatMap(([,items])=>items.map(([k,,v])=>[k,v])));
export const allMetrics=Object.fromEntries(Object.keys(recommended).map(k=>[k,true]));
export const cycleColors=["#ed7777","#eda35d","#e6d56b","#70c998","#72a8f0","#8276d7","#bf8ad9"];
export function displayPrefs(storage){try{const a=JSON.parse(storage.getItem(HEALTH_PREF_KEY)||"{}");return {visible:{...recommended,...a.visible,...(a.version===2?{}:{cycles:false,cycleCount:false,cycleMedian:false,cycleCV:false,deepLatency:false,remLatency:false})},smooth:a.smooth===true,nightCurve:a.nightCurve!==false,nightCurvature:NIGHT_CURVATURE,minimumAwakeMinutes:a.minimumAwakeMinutes===0?0:30,full:a.full===true,baseline:a.baseline!==false};}catch{return {visible:{...recommended},smooth:false,nightCurve:true,nightCurvature:NIGHT_CURVATURE,minimumAwakeMinutes:30,full:false,baseline:true};}}
export const quantile=(values,p)=>{const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;const i=(a.length-1)*p,j=Math.floor(i);return a[j]+(a[Math.min(j+1,a.length-1)]-a[j])*(i-j);};
export function distribution(values){const a=values.filter(v=>Number.isFinite(v)&&v>0);if(!a.length)return null;return {n:a.length,min:Math.min(...a),max:Math.max(...a),p10:quantile(a,.1),p90:quantile(a,.9),median:quantile(a,.5)};}
const MIN=60000;
const specific=new Set(["awake","light","deep","rem"]);
export function sleepCycles(timeline=[]){
 // Conservative NREM/REM episode detector, not a validated PSG scoring algorithm.
 // Require continuous classified intervals, 15 min NREM, 5 min REM (first exempt).
 const first=timeline.find(s=>s.state==="light"||s.state==="deep"||s.state==="rem");
 const latency=state=>{const s=timeline.find(x=>x.state===state);return first&&s?(s.start-first.start)/MIN:null;};
 let cycles=[],current=[],nrem=0,rem=0,remEnded=false;
 const finish=(complete)=>{if(current.length){const start=current[0].start,end=current.at(-1).end;if(end>start)cycles.push({start,end,minutes:(end-start)/MIN,complete,segments:current});}current=[];nrem=0;rem=0;remEnded=false;};
 for(const s of timeline){
  if(!specific.has(s.state)){finish(false);continue;}
  if(!current.length&&s.state==="awake")continue;
  if(current.length&&current.at(-1).end!==s.start)finish(false);
  if((s.state==="light"||s.state==="deep")&&remEnded&&nrem>=15&&(rem>=5||(!cycles.some(c=>c.complete)&&rem>0)))finish(true);
  if(!current.length&&s.state==="awake")continue;
  current.push(s);
  const mins=(s.end-s.start)/MIN;
  if(s.state==="light"||s.state==="deep"){nrem+=mins;if(remEnded){rem=0;remEnded=false;}}
  if(s.state==="rem"){rem+=mins;remEnded=true;}
 }
 finish(remEnded&&nrem>=15&&(rem>=5||(!cycles.some(c=>c.complete)&&rem>0)));
 const valid=cycles.filter(c=>c.complete).map(c=>c.minutes),avg=valid.length?valid.reduce((a,b)=>a+b,0)/valid.length:null;
 return {cycles,count:valid.length,median:quantile(valid,.5),cv:valid.length>1?100*Math.sqrt(valid.reduce((a,b)=>a+(b-avg)**2,0)/valid.length)/avg:null,deepLatency:latency("deep"),remLatency:latency("rem"),awakenings:overnightAwake(timeline)?.count??null,transitions:timeline.slice(1).filter((s,i)=>specific.has(s.state)&&specific.has(timeline[i].state)&&s.start===timeline[i].end&&s.state!==timeline[i].state).length};
}
export function googleSegments(sleep){return (sleep?.segments||[]).map(s=>({start:s.start,end:s.end,state:s.state}));}
export function groupHeart(samples,sleepIntervals,workouts,dayStart,dayEnd,fallbackWorkouts=[]){
 const groups={sleep:[],day:[],exercise:[]},seen=new Set(),points=[];
 const windows=(items)=>items.map(s=>[stamp(s.startDate??s.start),stamp(s.endDate??s.end)]).filter(([a,b])=>b>a);
 const sw=windows(sleepIntervals||[]),ww=mergeExerciseWindows(workoutWindows(workouts),workoutWindows(fallbackWorkouts)).map(w=>[w.start,w.end]);
 const nativeCoverage=Array.isArray(workouts);
 for(const s of samples||[]){const t=stamp(s.startDate??s.start),v=Number(s.value);if(!Number.isFinite(t)||!Number.isFinite(v)||v<=0||seen.has(t+":"+v))continue;seen.add(t+":"+v);points.push({t,v});if(sw.some(([a,b])=>t>=a&&t<b))groups.sleep.push(v);else if(t>=dayStart&&t<dayEnd){if(ww.some(([a,b])=>t>=a&&t<b))groups.exercise.push(v);else if(nativeCoverage&&sw.length)groups.day.push(v);}}
 // Recovery only when observations are close to exercise end and +60 seconds.
 const near=(t)=>points.reduce((best,p)=>Math.abs(p.t-t)<=10000&&(!best||Math.abs(p.t-t)<Math.abs(best.t-t))?p:best,null);
 const recoveries=(ww||[]).filter(([,e])=>e>=dayStart&&e+60000<=dayEnd).map(([,e])=>{const a=near(e),b=near(e+60000);return a&&b&&b.t>a.t?a.v-b.v:null;}).filter(Number.isFinite);
 const sessions=ww.filter(([a,b])=>a<dayEnd&&b>dayStart).map(([start,end])=>{const a=Math.max(start,dayStart),b=Math.min(end,dayEnd),observed=points.filter(p=>p.t>=a&&p.t<b&&!sw.some(([x,y])=>p.t>=x&&p.t<y)),range=distribution(observed.map(p=>p.v)),first=observed.length?Math.min(...observed.map(p=>p.t)):null,last=observed.length?Math.max(...observed.map(p=>p.t)):null,atEnd=end<=dayEnd?near(end):null,after=end+60000<=dayEnd?near(end+60000):null;return {start:a,end:b,range,first,last,zoneHistogram:exerciseTimeHistogram(observed,a,b),recovery:atEnd&&after&&after.t>atEnd.t?atEnd.v-after.v:null}});
 return {...Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,distribution(v)])),hrr:quantile(recoveries,.5),recoveryCount:recoveries.length,exerciseSessions:sessions.length,sessions,workoutCoverage:nativeCoverage,sleepCoverage:sw.length>0};
}

export const NIGHT_CURVATURE=88;
export function normalizeCurvature(n){return Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):NIGHT_CURVATURE;}
// Preserve the recorded horizontal stage spans; interpolate only at adjoining boundaries.
// Unknown or missing intervals break the curve. At 0%, the result is a stepped path.
export function nightStagePath(timeline,x,y,curvature=NIGHT_CURVATURE){
 const fraction=normalizeCurvature(curvature)/200;
 const runs=[];let run=[];
 for(const s of timeline||[]){
  if(!specific.has(s.state)||!Number.isFinite(s.start)||!(s.end>s.start)){if(run.length)runs.push(run);run=[];continue;}
  if(run.length&&run.at(-1).end!==s.start){runs.push(run);run=[];}
  run.push(s);
 }
 if(run.length)runs.push(run);
 return runs.map(items=>{
  let d="M "+x(items[0].start)+" "+y(items[0].state);
  for(let i=1;i<items.length;i++){
   const a=items[i-1],b=items[i],left=x(a.end-(a.end-a.start)*fraction),right=x(b.start+(b.end-b.start)*fraction),ya=y(a.state),yb=y(b.state),mid=(left+right)/2;
   d+=" H "+left;
   d+=fraction===0?" V "+yb:" C "+mid+" "+ya+" "+mid+" "+yb+" "+right+" "+yb;
  }
  return d+" H "+x(items.at(-1).end);
 }).join(" ");
}
// Ring denominator includes awake and explicitly unclassified intervals, not only sleep.
export function sleepStageRing(minutes={}){
 const known=["awake","rem","light","deep","asleep","unknown"];
 const sums=Object.fromEntries(known.map(k=>[k,0]));
 for(const [key,value] of Object.entries(minutes||{})){
  if(!Number.isFinite(value)||value<=0)continue;
  const k=key.toLowerCase();const stage=k==="core"?"light":k==="sleeping"?"asleep":known.includes(k)?k:"unknown";
  sums[stage]+=value;
 }
 const total=Object.values(sums).reduce((a,b)=>a+b,0);let elapsed=0;
 const segments=known.filter(k=>sums[k]>0).map(state=>{const start=elapsed;elapsed+=sums[state];return {state,minutes:sums[state],start:start/total,end:elapsed/total};});
 return {total,asleep:sums.light+sums.deep+sums.rem+sums.asleep,segments};
}
export function heartChartScale(data,full=false,extremes=false,resting=null){
 const ranges=[data?.sleep,data?.day,data?.exercise].filter(Boolean);
 const hasResting=Number.isFinite(resting)&&resting>0;
 const lows=ranges.map(d=>full||extremes?d.min:d.p10).filter(Number.isFinite),highs=ranges.map(d=>full||extremes?d.max:d.p90).filter(Number.isFinite);
 if(hasResting){lows.push(resting);highs.push(resting);}
 if(!lows.length||!highs.length)return null;
 const lo=Math.max(0,Math.floor(Math.min(...lows)/20)*20),hi=Math.max(lo+20,Math.ceil(Math.max(...highs)/20)*20);
 return {lo,hi,hasResting};
}

export function compactStageDuration(minutes){
 const n=Math.max(0,Math.round(minutes)),h=Math.floor(n/60),m=n%60;
 return n===0?"<1m":(h?h+"h":"")+(h&&m?" ":"")+(m?m+"m":"");
}
// Labels are placed tangentially inside sufficiently wide arcs; tiny arcs receive a
// short leader to a collision-spaced label near the circumference, without resizing data.
export function stageRingLabels(segments){
 const r=83,c=2*Math.PI*r,point=(f,rad)=>({x:150+Math.sin(f*2*Math.PI)*rad,y:125-Math.cos(f*2*Math.PI)*rad});
 const labels=segments.map(s=>{
  const mid=(s.start+s.end)/2,angle=mid*360,text=compactStageDuration(s.minutes);
  const rotation=angle>90&&angle<270?angle-180:angle>=270?angle-360:angle;
  const p=point(mid,r),edge=point(mid,99),side=edge.x<150?"left":"right";
  return {...s,text,embedded:c*(s.end-s.start)>=text.length*6.6+6,x:p.x,y:p.y,rotation,edge,side,labelY:edge.y};
 });
 for(const side of ["left","right"]){
  const small=labels.filter(l=>!l.embedded&&l.side===side).sort((a,b)=>a.labelY-b.labelY);
  for(let i=0;i<small.length;i++)small[i].labelY=Math.max(14,small[i].labelY,i?small[i-1].labelY+16:14);
  if(small.length&&small.at(-1).labelY>236){
   small.at(-1).labelY=236;
   for(let i=small.length-2;i>=0;i--)small[i].labelY=Math.min(small[i].labelY,small[i+1].labelY-16);
  }
 }
 return labels;
}

export const roundHealthMinutes=(v,step=5)=>Number.isFinite(v)?Math.round(v/step)*step:null;
// Descriptive personal percentiles, not a clinical judgement or a universal target.
export function hrvDisplay(value,history=[]){const a=history.filter(v=>Number.isFinite(v)&&v>0),base=quantile(a,.5);if(!Number.isFinite(value)||value<=0||a.length<7||!base)return {color:"#a5ada8",label:"Not enough comparable history",base,n:a.length};
 const low=quantile(a,.1),lower=quantile(a,.25),upper=quantile(a,.75),high=quantile(a,.9);
 if(value>high&&value>base*1.2)return {color:"#a5ada8",label:"Unusually high · check context",base,n:a.length};
 if(value<low&&value<base*.75)return {color:"#df716b",label:"Well below usual",base,n:a.length};
 if(value<lower&&value<base*.9)return {color:"#d9a45e",label:"Below usual",base,n:a.length};
 if(value>=base&&value<=Math.max(high,base*1.1))return {color:"#259e70",label:"Upper usual range",base,n:a.length};
 return {color:"#8bc9a3",label:"Near usual range",base,n:a.length};
}
export function efficiencyDisplay(v){if(!Number.isFinite(v)||v<0||v>100)return {color:"#a5ada8",label:"Insufficient stage data"};return v>=95?{color:"#259e70",label:"High efficiency"}:v>=85?{color:"#8bc9a3",label:"Good efficiency"}:v>=75?{color:"#d9a45e",label:"Lower efficiency"}:{color:"#df716b",label:"Low efficiency"}}
export function heartRefreshState({connected=false,verifiedAt=0,hasData=false,now=Date.now(),historical=false}={}){return connected&&verifiedAt>0&&(historical||now-verifiedAt<=15*60000)?"live":hasData?"stale":"disconnected"}

 // Display-only overnight wake measure. The first 30 minutes after the first
 // recorded sleep stage and terminal waking are excluded. Unknown gaps are
 // not awake; percentages use observed sleep + awake time in the same window.
export function overnightAwake(timeline=[],minimumAwakeMinutes=0){
 const sleeping=s=>["light","deep","rem","asleep","sleeping","core"].includes(s.state);
 const valid=timeline.filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>s.start).slice().sort((a,b)=>a.start-b.start);
 const asleep=valid.filter(sleeping);if(!asleep.length)return null;
 const start=asleep[0].start+30*MIN,end=Math.max(...asleep.map(s=>s.end));if(end<=start)return null;
 let awake=0,observed=0,count=0,episode=0,previousEnd=null;const finish=()=>{if(episode>0&&episode>=minimumAwakeMinutes){awake+=episode;count++}episode=0};
 for(const s of valid){const duration=Math.max(0,Math.min(end,s.end)-Math.max(start,s.start))/MIN;if(!duration)continue;
  if(sleeping(s)||s.state==="awake")observed+=duration;
  if(s.state==="awake"){const a=Math.max(start,s.start),b=Math.min(end,s.end);if(previousEnd!==a)finish();episode+=duration;previousEnd=b;}else{finish();previousEnd=null;}
 }
 finish();
 return observed>0?{minutes:awake,percent:100*awake/observed,observedMinutes:observed,count}:null;
}

const exerciseTitle=/\b(gym|workout|exercise|climbing|bouldering|running|jogging|cycling|swimming|strength training|weightlifting|weight training|resistance training|football|basketball|tennis|badminton|hiking|walking|yoga|pilates|dance|dancing|aerobics|rowing|boxing|cardio|run|swim|walk)\b/i;
const validDay=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s);
const validTime=s=>typeof s==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const stamp=v=>typeof v==="number"&&Number.isFinite(v)?v:Date.parse(v);
export function workoutWindows(records=[],kind="native"){
 return (Array.isArray(records)?records:[]).flatMap(w=>{
  const start=stamp(w.startDate??w.start??w.date),explicitEnd=stamp(w.endDate??w.end);
  const duration=kind==="cache"?Number(w.duration)*60000:Number(w.duration)*1000;
  const end=explicitEnd>start?explicitEnd:Number.isFinite(duration)&&duration>0?start+duration:NaN;
  return Number.isFinite(start)&&end>start?[{start,end}]:[];
 });
}
export function confirmedExerciseWindows(events=[]){
 return (Array.isArray(events)?events:[]).flatMap(e=>{
  if(e.plannerStatus!=="completed"||e.scrapped||e.allDay||e.schoolDay||!validDay(e.date)||!validTime(e.startTime)||!validTime(e.endTime))return [];
  const evidence=Array.isArray(e.activityEvidence)&&e.activityEvidence.some(x=>String(x?.sourceId||"").startsWith("workout:"));
  const typed=[e.title,e.activityType,e.workoutType].filter(v=>typeof v==="string").join(" ");
  if(!evidence&&!exerciseTitle.test(typed))return [];
  const start=Date.parse(e.date+"T"+e.startTime+":00"),end=Date.parse(e.date+"T"+e.endTime+":00");
  return end>start?[{start,end}]:[];
 });
}
export function mergeExerciseWindows(...lists){
 const rows=lists.flat().filter(w=>Number.isFinite(w?.start)&&Number.isFinite(w?.end)&&w.end>w.start).sort((a,b)=>a.start-b.start||a.end-b.end),merged=[];
 for(const row of rows){const last=merged.at(-1);if(last&&row.start<=last.end)last.end=Math.max(last.end,row.end);else merged.push({...row});}
 return merged;
}
