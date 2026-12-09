// Display settings and conservative, descriptive health statistics.
export const HEALTH_PREF_KEY="ft_health_display_v1";
export const GROUPS=[
 ["Sleep timing",[["duration","Time asleep",true],["timing","Sleep start / end",true],["efficiency","Sleep efficiency",true],["awake","Awake time",true],["naps","Naps",true],["usual","Personal sleep comparison",true]]],
 ["Sleep architecture",[["stages","Stage timeline",true],["cycles","Cycle comparison",true],["cycleCount","Completed cycles",true],["cycleMedian","Median cycle length",true],["cycleCV","Cycle variability",true],["deepLatency","First deep sleep",true],["remLatency","First REM",true],["fragmentation","Awakenings",true],["stageTotals","Stage durations",true],["transitions","Stage transitions",false]]],
 ["Heart and recovery",[["ranges","Heart rate by context",true],["resting","Resting heart rate",true],["hrv","Heart rate variability",true],["hrr","Heart rate recovery",true],["recovery","Recovery estimate",true],["extremes","Absolute minimum / maximum",false],["sleepHR","Mean sleeping heart rate",false],["nonRem","Non-REM heart rate",false],["resp","Respiratory rate",false],["oxygen","Oxygen saturation",false],["temperature","Sleep temperature deviation",false]]]];
export const recommended=Object.fromEntries(GROUPS.flatMap(([,items])=>items.map(([k,,v])=>[k,v])));
export const allMetrics=Object.fromEntries(Object.keys(recommended).map(k=>[k,true]));
export const cycleColors=["#ed7777","#eda35d","#e6d56b","#70c998","#72a8f0","#8276d7","#bf8ad9"];
export function displayPrefs(storage){try{const a=JSON.parse(storage.getItem(HEALTH_PREF_KEY)||"{}");return {visible:{...recommended,...a.visible},smooth:a.smooth===true,full:a.full===true,baseline:a.baseline!==false};}catch{return {visible:{...recommended},smooth:false,full:false,baseline:true};}}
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
 return {cycles,count:valid.length,median:quantile(valid,.5),cv:valid.length>1?100*Math.sqrt(valid.reduce((a,b)=>a+(b-avg)**2,0)/valid.length)/avg:null,deepLatency:latency("deep"),remLatency:latency("rem"),awakenings:first?timeline.filter(s=>s.state==="awake"&&s.start>=first.start).length:null,transitions:timeline.slice(1).filter((s,i)=>specific.has(s.state)&&specific.has(timeline[i].state)&&s.start===timeline[i].end&&s.state!==timeline[i].state).length};
}
export function googleSegments(sleep){return (sleep?.segments||[]).map(s=>({start:s.start,end:s.end,state:s.state}));}
export function groupHeart(samples,sleepIntervals,workouts,dayStart,dayEnd){
 const groups={sleep:[],day:[],exercise:[]},seen=new Set(),points=[];
 const windows=(items)=>items.map(s=>[Date.parse(s.startDate||s.start),Date.parse(s.endDate||s.end)]).filter(([a,b])=>b>a);
 const sw=windows(sleepIntervals),ww=workouts===null?null:windows(workouts);
 for(const s of samples||[]){const t=Date.parse(s.startDate||s.start),v=s.value;if(!Number.isFinite(t)||!Number.isFinite(v)||v<=0||seen.has(t+":"+v))continue;seen.add(t+":"+v);points.push({t,v});if(sw.some(([a,b])=>t>=a&&t<b))groups.sleep.push(v);else if(t>=dayStart&&t<dayEnd&&ww){if(ww.some(([a,b])=>t>=a&&t<b))groups.exercise.push(v);else if(sw.length)groups.day.push(v);}}
 // Recovery only when observations are close to exercise end and +60 seconds.
 const near=(t)=>points.reduce((best,p)=>Math.abs(p.t-t)<=10000&&(!best||Math.abs(p.t-t)<Math.abs(best.t-t))?p:best,null);
 const recoveries=(ww||[]).filter(([,e])=>e>=dayStart&&e<dayEnd).map(([,e])=>{const a=near(e),b=near(e+60000);return a&&b&&b.t>a.t?a.v-b.v:null;}).filter(Number.isFinite);
 return {...Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,distribution(v)])),hrr:quantile(recoveries,.5),recoveryCount:recoveries.length};
}
