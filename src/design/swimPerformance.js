// Descriptive performance, not population health standards.
// Use the exact same recorded lengths for numerator and denominator.
import {swimTimeline} from "./swimmingJournal.js";
const positive=v=>Number.isFinite(v)&&v>0;
const sum=a=>a.reduce((s,x)=>s+x,0);
const average=a=>a.length?sum(a)/a.length:null;
export function swimQuantile(values,p){const a=values.filter(Number.isFinite).slice().sort((x,y)=>x-y);if(!a.length)return null;const j=(a.length-1)*p,i=Math.floor(j);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(j-i);}
export const SWIM_METRICS=[{id:"pace",label:"Pace",unit:"/100m",duration:true},{id:"strokes",label:"Strokes per length",unit:""},{id:"rate",label:"Stroke rate",unit:"/min"},{id:"distancePerStroke",label:"Distance per stroke",unit:"m"},{id:"swolf",label:"SWOLF",unit:""},{id:"variation",label:"Time variation",unit:"%"}];
export function strokeGroups(t){return [...new Set((t?.lengths||[]).map(r=>r.stroke||"Unknown"))].sort();}
export function swimPerformance(w,stroke="All"){
 const t=swimTimeline(w);if(!t)return null;
 const rows=t.lengths.filter(r=>stroke==="All"||(r.stroke||"Unknown")===stroke);
 if(!rows.length)return null;
 const distanceRows=rows.filter(r=>positive(r.distance)),strokeRows=rows.filter(r=>Number.isInteger(r.strokes)&&r.strokes>0),efficiencyRows=strokeRows.filter(r=>positive(r.distance)),time=r=>(r.end-r.start)/1000;
 const lengths=rows.map(time),distance=sum(distanceRows.map(r=>r.distance)),active=sum(distanceRows.map(time)),totalStrokes=sum(strokeRows.map(r=>r.strokes)),strokeTime=sum(strokeRows.map(time)),mean=average(lengths);
 // Variation (CV) only for three or more lengths of the same known distance.
 const equalDistance=rows.every(r=>positive(r.distance)&&Math.abs(r.distance-rows[0].distance)<.01);
 const pace=distance>0?100*active/distance:null,variation=equalDistance&&rows.length>=3&&mean>0?100*Math.sqrt(average(lengths.map(v=>(v-mean)**2)))/mean:null;
 return {stroke,n:rows.length,pace,strokes:equalDistance?average(strokeRows.map(r=>r.strokes)):null,rate:strokeTime>0?60*totalStrokes/strokeTime:null,distancePerStroke:efficiencyRows.length?sum(efficiencyRows.map(r=>r.distance))/sum(efficiencyRows.map(r=>r.strokes)):null,swolf:equalDistance?average(strokeRows.map(r=>time(r)+r.strokes)):null,variation,counts:{pace:distanceRows.length,strokes:strokeRows.length,rate:strokeRows.length,distancePerStroke:efficiencyRows.length,swolf:strokeRows.length,variation:variation===null?0:rows.length},distance,active,medianLength:swimQuantile(lengths,.5),fastestLength:Math.min(...lengths)};
}
export function swimPriorComparisons(current,records,stroke){if(!positive(current?.poolLength)||!stroke||stroke==="All"||stroke==="Unknown"||!current.googleSwim)return {};
 const now=swimPerformance(current,stroke);if(!now||now.n<3)return {};
 const seen=new Set(),prior=[];
 for(const row of (records||[]).slice().sort((a,b)=>b.startMs-a.startMs)){if(!row?.id?.startsWith("google-swim:")||row.endMs>current.startMs||!positive(row.poolLength)||Math.abs(row.poolLength-current.poolLength)>.01||seen.has(row.id)||prior.some(x=>row.startMs<x.endMs&&row.endMs>x.startMs))continue;seen.add(row.id);const p=swimPerformance(row,stroke);if(p&&p.n>=3)prior.push({...p,startMs:row.startMs,endMs:row.endMs});if(prior.length>=20)break;}
 return Object.fromEntries(SWIM_METRICS.flatMap(({id})=>{if(!Number.isFinite(now[id])||now.counts[id]!==now.n)return [];const values=prior.filter(p=>p.counts[id]===p.n&&Number.isFinite(p[id])).map(p=>p[id]);if(values.length<3)return [];return [[id,{n:values.length,median:swimQuantile(values,.5),low:swimQuantile(values,.25),high:swimQuantile(values,.75),today:now[id]}]];}));
}
