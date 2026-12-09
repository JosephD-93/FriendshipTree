import React,{useEffect,useRef,useState} from "react";
import {Info,Settings2} from "lucide-react";
import {stageSummary,median} from "./sleepInsights.js";
import {GROUPS,recommended,allMetrics,displayPrefs,HEALTH_PREF_KEY,cycleColors,sleepCycles,groupHeart,nightStagePath,sleepStageRing,heartChartScale,stageRingLabels,NIGHT_CURVATURE} from "./healthDashboardModel.js";
import {normalizeSleepSamples} from "./sleepArchive.js";
import "./HealthDashboard.css";
const stages=["awake","rem","light","deep"],colors=["#b3a18d","#b2b9de","#729ca9","#8290bc"],label=s=>s[0].toUpperCase()+s.slice(1),finite=Number.isFinite;
const fmt=(v,u="")=>finite(v)?Math.round(v*10)/10+(u?" "+u:""):"—";
const duration=v=>finite(v)?Math.floor(Math.round(v)/60)+"h "+Math.round(v)%60+"m":"—";
const clock=t=>t&&finite(Date.parse(t))?new Date(t).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}):"—";
const MIN=60000;
function InfoTip({children,name="this section"}){
 const ref=useRef(null);
 const open=e=>{const dialog=ref.current;if(!dialog)return;const style=getComputedStyle(e.currentTarget);dialog.style.color=style.color;
  let surface=e.currentTarget,background="";while(surface){const c=getComputedStyle(surface).backgroundColor;if(c&&c!=="transparent"&&c!=="rgba(0, 0, 0, 0)"&&!/^rgba\(/.test(c)){background=c;break;}surface=surface.parentElement;}
  dialog.style.backgroundColor=background||"#18342e";dialog.showModal();};
 return <span className="ft-hd-info"><button type="button" className="ft-hd-info-trigger" aria-label={"About "+name} onClick={open}><Info size={15}/></button><dialog ref={ref} className="ft-hd-info-dialog" aria-label={"About "+name} onClick={e=>{if(e.target===e.currentTarget)ref.current?.close();}}><div><p>{children}</p><button type="button" onClick={()=>ref.current?.close()}>Close</button></div></dialog></span>;
}
function Section({name,info,children}){return <section className="ft-hd-card"><header><strong>{name}</strong>{info&&<InfoTip name={name}>{info}</InfoTip>}</header>{children}</section>;}
function Metric({name,value,info,base,unit}){return <div className="ft-hd-row"><span>{name}{info&&<InfoTip name={name}>{info}</InfoTip>}</span><div><b>{value}</b>{finite(base)&&<small>Usual {fmt(base,unit)}</small>}</div></div>;}
function pathFor(segs,x,y,smooth){
 let d="",prev=null;for(const s of segs){const k=stages.indexOf(s.state);if(k<0){prev=null;continue;}const a=x(s.start),b=x(s.end),h=y(k);if(prev&&prev.end===s.start){const t=Math.min(3,(b-a)/3);d+=smooth?" C "+a+" "+prev.y+" "+a+" "+h+" "+(a+t)+" "+h:" V "+h;}else d+=" M "+a+" "+h;d+=" H "+b;prev={end:s.end,y:h};}return d;
}
function StageChart({summary,curve,timing}){
 const t=summary.timeline,start=t[0].start,end=t.at(-1).end,x=v=>49+280*(v-start)/(end-start),y=i=>(timing?32:13)+i*29;
 return <svg className="ft-hd-svg" viewBox={"0 0 340 "+(timing?132:113)} role="img" aria-label="Sleep stage timeline">
 {timing&&<g className="ft-hd-night-times"><text x="49" y="12" textAnchor="start">{clock(new Date(start).toISOString())}</text><text x="329" y="12" textAnchor="end">{clock(new Date(end).toISOString())}</text></g>}
 {stages.map((s,i)=><g key={s}><text x="2" y={y(i)+4}>{s==="rem"?"REM":label(s)}</text><rect x="49" y={y(i)-7} width="280" height="14" rx="7" className="ft-hd-track"/></g>)}
 {t.map((s,i)=>{const k=stages.indexOf(s.state);return k<0?null:<rect key={i} x={x(s.start)} y={y(k)-7} width={Math.max(.4,x(s.end)-x(s.start))} height="14" rx="3" fill={colors[k]}/>})}
 {curve&&<path d={nightStagePath(t,x,s=>y(stages.indexOf(s)),NIGHT_CURVATURE)} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
 </svg>;
}
function CycleChart({analysis,smooth}){const [selected,setSelected]=useState(-1),cs=analysis.cycles,max=Math.max(120,Math.ceil(Math.max(0,...cs.map(c=>c.minutes))/30)*30),x=v=>44+284*v/max,offset=Math.max(20,cs.length*13+8),y=i=>offset+18+i*43,axis=y(3)+30;return <svg className="ft-hd-svg" viewBox={"0 0 340 "+(axis+35)} role="img" aria-label="Aligned estimated sleep cycles">{stages.map((s,i)=><g key={s}><text x="1" y={y(i)+4}>{label(s)}</text><path d={"M44 "+y(i)+" H328"} className="ft-hd-grid"/></g>)}{Array.from({length:Math.floor(max/30)+1},(_,i)=>i*30).map(v=><g key={v}><path d={"M"+x(v)+" "+y(0)+" V"+axis} className="ft-hd-grid"/><text x={x(v)} y={axis+12} textAnchor="middle">{v}</text></g>)}{cs.map((c,i)=>{const color=cycleColors[i%7],last=c.segments.at(-1),endX=x(c.minutes),endY=y(stages.indexOf(last.state)),yy=12+i*13,xx=t=>x((t-c.start)/MIN);return <g key={c.start} opacity={selected<0||selected===i?1:.13} onClick={()=>setSelected(selected===i?-1:i)}><path d={pathFor(c.segments,xx,y,smooth)} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeDasharray={c.complete?undefined:"4 3"}/><path d={"M"+endX+" "+(yy+3)+" V"+endY} stroke={color} opacity=".5" strokeWidth=".8"/><circle cx={endX} cy={endY} r="4.3" fill={c.complete?color:"var(--hd-surface)"} stroke={color} strokeWidth="1.5"/><text x={endX} y={yy} textAnchor="middle" style={{fill:color,fontWeight:700}}>{Math.round(c.minutes)}</text></g>})}<text x="186" y={axis+29} textAnchor="middle">Minutes from start of cycle</text></svg>;}
function StageRing({minutes,sleepMinutes}){
 const ring=sleepStageRing(minutes);if(!ring.total)return null;
 const palette={awake:colors[0],rem:colors[1],light:colors[2],deep:colors[3],asleep:"#8799ad",unknown:"#727b80"},names={awake:"Awake",rem:"REM",light:"Light",deep:"Deep",asleep:"Unclassified sleep",unknown:"Unknown"};
 const r=83,c=2*Math.PI*r,labels=stageRingLabels(ring.segments);
 return <div className="ft-hd-stage-ring ft-hd-embedded-ring">
 <svg viewBox="0 0 300 250" role="img" aria-label="Sleep stage durations written on the circumference" className="ft-hd-svg">
 <circle cx="150" cy="125" r={r} fill="none" stroke="currentColor" opacity=".1" strokeWidth="32"/>
 {ring.segments.map(s=><circle key={s.state} cx="150" cy="125" r={r} fill="none" stroke={palette[s.state]} strokeWidth="32" strokeDasharray={c*(s.end-s.start)+" "+c*(1-s.end+s.start)} strokeDashoffset={-c*s.start} transform="rotate(-90 150 125)"><title>{names[s.state]}: {duration(s.minutes)}</title></circle>)}
 {labels.map(l=>l.embedded?<text key={l.state} x={l.x} y={l.y} dominantBaseline="central" textAnchor="middle" transform={"rotate("+l.rotation+" "+l.x+" "+l.y+")"} className="ft-hd-ring-duration">{l.text}</text>:<g key={l.state}><path d={"M "+l.edge.x+" "+l.edge.y+" L "+(l.side==="left"?44:256)+" "+l.labelY} fill="none" stroke={palette[l.state]} strokeWidth="1.4"/><text x={l.side==="left"?40:260} y={l.labelY} dominantBaseline="central" textAnchor={l.side==="left"?"end":"start"} className="ft-hd-ring-small-duration">{l.text}</text></g>)}
 <text x="150" y="121" textAnchor="middle" style={{fontSize:20,fontWeight:700}}>{duration(finite(sleepMinutes)?sleepMinutes:ring.asleep)}</text><text x="150" y="138" textAnchor="middle">Asleep</text>
 </svg>
 <div className="ft-hd-ring-key">{ring.segments.map(s=><span key={s.state}><i style={{background:palette[s.state]}}/>{names[s.state]}</span>)}</div>
 </div>;
}
function HeartChart({data,full,extremes,resting}){
 const ds=[["Sleep",data?.sleep,"#a69bd9"],["Daytime",data?.day,"#83b8d3"],["Exercise",data?.exercise,"#d6b479"]],scale=heartChartScale(data,full,extremes,resting);
 if(!scale)return <small>No timestamped heart rate samples available.</small>;
 const {lo,hi,hasResting}=scale,y=v=>270-230*(v-lo)/(hi-lo);
 return <div><svg className="ft-hd-svg" viewBox="0 0 340 300" role="img" aria-label="Heart rate distributions on shared BPM scale, including provider resting heart rate on daytime column">{Array.from({length:(hi-lo)/20+1},(_,i)=>lo+i*20).map(v=><g key={v}><text x="28" y={y(v)+3} textAnchor="end">{v}</text><path d={"M35 "+y(v)+" H334"} className="ft-hd-grid"/></g>)}{ds.map(([name,d,c],i)=>{const x=67+i*101,a=d&&(full?d.min:d.p10),b=d&&(full?d.max:d.p90);return <g key={name}><text x={x+15} y="18" textAnchor="middle">{name}</text>{d?<><line x1={x} x2={x} y1={y(a)} y2={y(b)} stroke={c} strokeWidth="12" strokeLinecap="round" opacity=".55"/>{(extremes&&!full?[d.min,d.max]:[]).map((v,j)=><circle key={j} cx={x} cy={y(v)} r="3" fill="none" stroke={c}/>)}{[b,d.median,a].map((v,j)=><g key={j}><circle cx={x} cy={y(v)} r={j===1?5:3} fill={c} stroke="var(--hd-surface)" strokeWidth="1"/><text x={x+10} y={y(v)+3+(j===0?-8:j===2?8:0)} style={{fill:c,fontWeight:j===1?700:400}}>{Math.round(v)}</text></g>)}</>:<text x={x+15} y="291" textAnchor="middle">No readings</text>}{d&&<text x={x+15} y="291" textAnchor="middle">{d.n} readings</text>}{i===1&&hasResting&&<g aria-label={"Resting heart rate "+fmt(resting,"bpm")}><title>Provider resting heart rate: {fmt(resting,"bpm")}; not part of the daytime range calculation.</title><circle cx={x} cy={y(resting)} r="5" className="ft-hd-rest-dot"/><text x={x-9} y={y(resting)+3} textAnchor="end" className="ft-hd-rest-text">{Math.round(resting)}</text></g>}</g>})}</svg>{hasResting&&<small className="ft-hd-rest-key"><i/> Resting HR · provider estimate</small>}</div>;
}
async function nativeHeart(day,sleep,interactive){
 const h=window.Capacitor?.Plugins?.Health||window.Capacitor?.Plugins?.CapgoHealth;if(!h)return null;
 const types=["heartRate","workouts","sleep"];let auth=await h.checkAuthorization({read:types,write:[]});if(interactive&&types.some(t=>!auth?.readAuthorized?.includes(t))){await h.requestAuthorization({read:types,write:[]});auth=await h.checkAuthorization({read:types,write:[]});}const allowed=auth?.readAuthorized||[];if(!allowed.includes("heartRate"))return null;
 const date=new Date(day+"T00:00:00"),dayStart=+date;date.setDate(date.getDate()+1);const dayEnd=Math.min(Date.now(),+date);if(dayEnd<=dayStart)return null;
 const start=Math.min(dayStart,Date.parse(sleep?.start)||dayStart),end=Math.max(dayEnd,Date.parse(sleep?.end)||dayEnd),samples=[];let truncated=false;
 // Chunk queries to avoid silently using a truncated whole-day sample set.
 for(let a=start;a<end;a+=3600000){const b=Math.min(end,a+3600000);const r=await h.readSamples({dataType:"heartRate",startDate:new Date(a).toISOString(),endDate:new Date(b).toISOString(),limit:5000,ascending:true});if(!Array.isArray(r?.samples))throw Error("Heart rate unavailable");if(r.samples.length>=5000)truncated=true;samples.push(...r.samples);}
 if(truncated)throw Error("Heart rate sample limit reached");
 let workouts=null;if(allowed.includes("workouts")){try{workouts=[];let anchor,seen=new Set();do{const r=await h.queryWorkouts({startDate:new Date(start).toISOString(),endDate:new Date(end).toISOString(),limit:100,anchor});if(!Array.isArray(r?.workouts))throw Error();workouts.push(...r.workouts);anchor=r.anchor;if(anchor&&seen.has(anchor))throw Error();seen.add(anchor);}while(anchor&&seen.size<100);if(anchor)workouts=null;}catch{workouts=null;}}
 let intervals=sleep?.start&&sleep?.end?[{start:sleep.start,end:sleep.end}]:[];
 if(allowed.includes("sleep")){try{const r=await h.readSamples({dataType:"sleep",startDate:new Date(start).toISOString(),endDate:new Date(end).toISOString(),limit:1000,ascending:true});if(Array.isArray(r?.samples)&&r.samples.length<1000)intervals.push(...normalizeSleepSamples(r.samples).filter(s=>["asleep","sleeping","light","deep","rem"].includes(s.state)));}catch{}}
 return groupHeart(samples,intervals,workouts,dayStart,dayEnd);
}
function useHealthDisplayPrefs(){
 const [prefs,setPrefs]=useState(()=>displayPrefs(localStorage));
 useEffect(()=>{const read=()=>setPrefs(displayPrefs(localStorage));window.addEventListener("ft-health-display",read);return()=>window.removeEventListener("ft-health-display",read);},[]);
 const show=k=>prefs.visible[k]===true,update=next=>{setPrefs(next);try{localStorage.setItem(HEALTH_PREF_KEY,JSON.stringify(next));window.dispatchEvent(new Event("ft-health-display"));}catch{}};
 const toggle=(k,v)=>update({...prefs,[k]:v});
 return {prefs,show,update,toggle};
}
export function HealthDisplaySettings(){
 const {prefs,show,update,toggle}=useHealthDisplayPrefs();
 return <details className="ft-hd-settings"><summary><Settings2 size={16}/> Display settings</summary><div className="ft-hd-buttons"><button onClick={()=>update({...prefs,visible:{...recommended}})}>Recommended</button><button onClick={()=>update({...prefs,visible:{...allMetrics}})}>Show all</button><button onClick={()=>update({...prefs,visible:Object.fromEntries(Object.keys(recommended).map(k=>[k,false]))})}>Hide all</button></div>{GROUPS.map(([name,items])=><details key={name}><summary>{name} · {items.filter(([k])=>show(k)).length}/{items.length}</summary>{items.map(([k,n])=><label key={k}><input type="checkbox" checked={show(k)} onChange={e=>update({...prefs,visible:{...prefs.visible,[k]:e.target.checked}})}/>{n}</label>)}</details>)}<label><input type="checkbox" checked={prefs.nightCurve} onChange={e=>toggle("nightCurve",e.target.checked)}/> Sleep cycle trend line</label><label><input type="checkbox" checked={prefs.smooth} onChange={e=>toggle("smooth",e.target.checked)}/> Smooth cycle comparison</label><label><input type="checkbox" checked={prefs.baseline} onChange={e=>toggle("baseline",e.target.checked)}/> Personal comparison</label></details>;
}
export default function HealthDashboard({day,sleep,segments=[],vitals={},history={},readiness,estimated=false,externalSettings=false}){
 const {prefs,show,toggle}=useHealthDisplayPrefs();
 const [heart,setHeart]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const actual=!estimated&&sleep?.start&&sleep?.end?stageSummary(segments,{bedtime:sleep.start,waketime:sleep.end}):null;
 const architecture=actual?.classified>0?actual:null,analysis=architecture?sleepCycles(architecture.timeline):null;
 useEffect(()=>{let active=true;setHeart(null);setStatus("");nativeHeart(day,estimated?null:sleep,false).then(v=>{if(active)setHeart(v);}).catch(()=>{});return()=>{active=false;};},[day,sleep?.start,sleep?.end,estimated]);
 const refresh=async()=>{setBusy(true);setStatus("");try{setHeart(await nativeHeart(day,estimated?null:sleep,true));}catch(e){setStatus(e.message||"Heart rate unavailable");}finally{setBusy(false);}};
 const historical=k=>median(Object.entries(history).filter(([d])=>d<day&&Date.parse(day)-Date.parse(d)<=30*86400000).map(([,v])=>v?.[k]));
 const metric=(k,n,v,info,base,unit)=>show(k)&&v!=="—"&&<Metric name={n} value={v} info={info} base={prefs.baseline?base:null} unit={unit}/>;
 return <div className="ft-hd">

 {["duration","timing","efficiency","awake","naps","usual"].some(show)&&<Section name="Sleep timing" info="Phone inactivity, when used, is an estimate rather than measured sleep. Personal sleep comparisons use prior measured nights.">{metric("duration","Time asleep",duration(sleep?.minutes),null)}{show("timing")&&!(architecture&&show("stages"))&&sleep?.start&&<div className="ft-hd-row"><span>Start / end</span><b>{clock(sleep.start)} – {clock(sleep.end)}</b></div>}{metric("efficiency","Sleep efficiency",fmt(actual?.efficiency,"%"),"Time asleep divided by the fully classified sleep window.")}{metric("awake","Awake time",duration(actual?.awake??sleep?.awake),null)}{metric("naps","Naps",duration(sleep?.napMinutes),null)}{metric("usual","Personal sleep median",duration(sleep?.usual),null)}</Section>}
 {["stages","cycles","cycleCount","cycleMedian","cycleCV","deepLatency","remLatency","fragmentation","stageTotals","transitions"].some(show)&&!estimated&&<Section name="Sleep architecture" info="Wearable stages are estimates. The full-night curve is visual interpolation only. Cycle detection is a conservative NREM/REM approximation, not clinical scoring; incomplete cycles are excluded from duration statistics. The stage ring includes awake and unknown intervals if available; the coloured arcs show the duration of each stage.">{architecture&&show("stages")&&<StageChart summary={architecture} curve={prefs.nightCurve} timing={show("timing")}/>}
 {analysis&&analysis.cycles.length>0&&["cycles","cycleCount","cycleMedian","cycleCV","deepLatency","remLatency"].some(show)&&<>{show("cycles")&&<strong className="ft-hd-subtitle">Cycle comparison</strong>}<div className={show("cycles")?"ft-hd-cycle-layout":""}>{show("cycles")&&<CycleChart analysis={analysis} smooth={prefs.smooth}/>}<div>{metric("cycleCount","Cycles",String(analysis.count),null)}{metric("cycleMedian","Median",fmt(analysis.median,"min"),null)}{metric("cycleCV","Variability",fmt(analysis.cv,"%"),"Coefficient of variation; lower is not automatically healthier.")}{metric("deepLatency","First deep",fmt(analysis.deepLatency,"min"),"Time from sleep onset; faster is not necessarily better.")}{metric("remLatency","First REM",fmt(analysis.remLatency,"min"),"Time from sleep onset.")}</div></div></>}
 {analysis&&metric("fragmentation","Awakenings",String(analysis.awakenings??"—"),null)}{analysis&&metric("transitions","Stage transitions",String(analysis.transitions),null)}{show("stageTotals")&&<StageRing minutes={actual?.classified>0?actual.minutes:sleep?.stages||actual?.minutes} sleepMinutes={sleep?.minutes}/>}{!architecture&&<small>Timestamped stages unavailable. Reimport Google Health history or refresh measured sleep.</small>}</Section>}
 {["ranges","resting","hrv","hrr","extremes","sleepHR","nonRem","resp","oxygen","temperature"].some(show)&&<Section name="Heart rate & recovery" info="Typical range is the 10th–90th percentile of recorded samples, not a clinical reference interval. The resting HR dot is a separate provider estimate, shown on the daytime scale without changing the daytime distribution. Compare like-for-like conditions.">{show("ranges")&&<><label className="ft-hd-toggle"><input type="checkbox" checked={prefs.full} onChange={e=>toggle("full",e.target.checked)}/> Full range</label><HeartChart data={heart} full={prefs.full} extremes={show("extremes")} resting={show("resting")?vitals.restingHeartRate:null}/><button type="button" onClick={refresh} disabled={busy}>{busy?"Reading…":"Refresh heart rate / workout permissions"}</button>{status&&<small role="status">{status}</small>}</>}
 {metric("resting","Resting heart rate",fmt(vitals.restingHeartRate,"bpm"),null,historical("restingHeartRate"),"bpm")}{metric("hrv","Heart rate variability",fmt(vitals.heartRateVariability,"ms"),"Autonomic recovery trend; compare consistent methods and conditions.",historical("heartRateVariability"),"ms")}{metric("hrr","Heart rate recovery",fmt(heart?.hrr,"bpm"),"Median decrease from recorded workout end to 60 seconds later, when samples are within 10 seconds of both points.")}{metric("sleepHR","Mean sleeping heart rate",fmt(vitals.heartRate,"bpm"),null,historical("heartRate"),"bpm")}{metric("nonRem","Non-REM heart rate",fmt(vitals.nonRemHeartRate,"bpm"),null)}{metric("resp","Respiratory rate",fmt(vitals.respiratoryRate,"/min"),null,historical("respiratoryRate"),"/min")}{metric("oxygen","Oxygen saturation",fmt(vitals.oxygenSaturation,"%"),null)}{metric("temperature","Sleep temperature deviation",fmt(vitals.temperature,"°C"),"Relative to provider baseline, not core temperature.")}</Section>}
 {show("recovery")&&<Section name="Recovery" info="FriendshipTree's local estimate uses HRV, resting heart rate and recent sleep; it is not Fitbit's score or medical advice."><b className="ft-hd-score">{readiness?.score??"—"}</b>{!readiness&&<small>Requires measured sleep and sufficient recovery history.</small>}</Section>}
 {!externalSettings&&<HealthDisplaySettings/>}
 </div>;
}
