import React,{useState,useEffect} from "react";
import {Info} from "lucide-react";
import {stageSummary} from "./sleepInsights.js";
import {overnightAwake,displayPrefs} from "./healthDashboardModel.js";
import {architectureNight,architectureHistory,personalStageRanges,cyclePlot,cycleChartPrefs,CYCLE_CHART_KEY,activitySleepPatterns,stageReference,stageReferenceSource,stageChartPrefs,STAGE_CHART_KEY,stagePlot,stageValuePosition,stageValueStatus} from "./sleepArchitectureAnalysis.js";
const min=n=>Math.round(n/5)*5+" min",pct=n=>Math.round(n)+"%",dur=n=>Math.floor(Math.round(n)/60)+"h "+Math.round(n)%60+"m";
export default function SleepArchitectureAnalysis({day,sleep,segments,archive,google,source,days,estimated,tasks=[],events=[]}){
 const night=estimated?null:architectureNight(sleep,segments),history=architectureHistory(day,archive,google,source,days),personal=personalStageRanges(night,history),patterns=activitySleepPatterns(history,tasks,events);
 const measured=night?.summary||(!estimated&&sleep?.start&&sleep?.end?stageSummary(segments,{bedtime:sleep.start,waketime:sleep.end}):null),prefs=displayPrefs(localStorage),awake=prefs.visible.awake?overnightAwake(measured?.timeline,prefs.minimumAwakeMinutes):null;
 return <section className="ft-hd-card ft-architecture-analysis"><header><strong>Sleep patterns & health</strong></header><small>Wearable estimates, not clinical measurements. Trends matter more than a single night's stages.</small>
 {night?<><details open><summary>Stage composition</summary><StageComposition night={night} personal={personal} awake={awake}/></details>
 <details><summary>Estimated cycles · {night.cycles.count} complete</summary><CycleComposition cycles={night.cycles.cycles}/></details></>:<><small>Reliable stage coverage not available for this night. No stage percentages or cycle interpretations calculated.</small><AwakePercentage awake={awake}/></>}
 <details><summary>Activities & sleep patterns</summary><small>Compares earlier nights by activities confirmed on the bedtime date, not by planned events. At least seven nights per group; other logged days may include unrecorded activities. Associations are exploratory, not causal.</small>{patterns.length?patterns.map(p=><div key={p.name} className="ft-analysis-stage"><div><strong>{p.name}</strong><b>{Math.abs(p.difference)<5?"Similar":min(Math.abs(p.difference))+(p.difference>0?" longer":" shorter")}</b></div><small>Median sleep {dur(p.withMinutes)} across {p.withN} logged days; {dur(p.otherMinutes)} across {p.otherN} other logged days.</small><small>Consider differences in bedtime, work schedules and sleep opportunity before changing your routine.</small></div>):<small>Not enough comparable logged days yet. Import more sleep history and confirm completed activities.</small>}</details>
 <details><summary>Health suggestions</summary><small>{night&&night.minutes<420?"Allow more sleep opportunity where possible; most adults need 7–9 hours.":night&&night.minutes>=420&&night.minutes<=540?"This night's recorded sleep is within broad adult duration guidance.":"Aim for sufficient sleep and assess how rested you feel."}</small><small>Keep a regular wake time, get daylight and regular physical activity, and avoid caffeine close to bedtime. Don't try to force more REM or deep sleep based on a wearable reading. If persistent sleepiness, unrefreshing sleep or breathing concerns affect your day, seek medical advice.</small><small><a href="https://www.nhs.uk/every-mind-matters/mental-health-issues/sleep/" target="_blank" rel="noreferrer">NHS sleep guidance</a> · <a href={stageReferenceSource} target="_blank" rel="noreferrer">Versa 3 field study</a> (not a laboratory accuracy validation).</small></details>
 </section>;
}

function AwakePercentage({awake}){
 if(!awake||!(awake.minutes>0))return null;
 const percentage=awake.percent<.1?"<0.1%":(Math.round(awake.percent*10)/10)+"%";
 return <div className="ft-stage-awake" title="Awake time after the first 30 minutes of recorded sleep and before the last sleep stage ends, as a percentage of observed time. The display setting can exclude awake episodes shorter than 30 minutes. Unknown gaps excluded."><span><i/>Awake</span><b>{percentage} · {Math.max(1,Math.round(awake.minutes))}m</b></div>;
}
function StageComposition({night,personal,awake}){
 const [prefs,setPrefs]=useState(()=>stageChartPrefs(localStorage)),[info,setInfo]=useState(false);
 useEffect(()=>{try{localStorage.setItem(STAGE_CHART_KEY,JSON.stringify(prefs))}catch{}},[prefs]);
 const update=(key,value)=>setPrefs(p=>({...p,[key]:value}));
 const plot=stagePlot(night,personal,prefs.mode,prefs.population),centred=plot.mode==="centred";
 const left=12,right=328,w=right-left,rowHeight=57,axis=plot.rows.length*rowHeight;
 const x=(v,r)=>left+w*stageValuePosition(v,r,plot),tickX=v=>left+w*(v-plot.min)/(plot.max-plot.min);
 const valueColor=r=>({usual:r.color,above:"#edb56f",below:"#9cbce7",unknown:"#b7bdc5"}[stageValueStatus(r)]);
 const num=v=>Math.round(v);
 // Labels stay on the true endpoints, with short leader lines if their text
 // would otherwise touch or extend beyond the chart.
 const paired=(a,b)=>{let l=Math.max(14,Math.min(326,a)),r=Math.max(14,Math.min(326,b));if(r-l<24){const mid=(l+r)/2;l=Math.max(14,Math.min(302,mid-12));r=l+24;}return [l,r];};
 return <div className="ft-stage-composition">
 <div className="ft-stage-chart-tools"><div className="ft-stage-chart-modes" role="group" aria-label="Stage graph layout"><button type="button" aria-pressed={!centred} onClick={()=>update("mode","absolute")}>Absolute</button><button type="button" aria-pressed={centred} disabled={!personal} title={!personal?"Seven classified prior nights are needed":undefined} onClick={()=>update("mode","centred")}>Centred</button></div><button type="button" className="ft-stage-info" aria-label="Sleep stages and chart information" aria-expanded={info} onClick={()=>setInfo(v=>!v)}><Info size={19}/></button></div>
 {info&&<div className="ft-stage-info-panel"><strong>Sleep stages</strong>{plot.rows.map(r=><div key={r.key} className="ft-stage-info-row"><i style={{background:r.color}}/><div><b>{r.label} {r.key==="light"?"(N1 / N2)":r.key==="deep"?"(N3)":"(rapid eye movement)"}</b><span>{r.role}</span></div></div>)}<small>All stages contribute to healthy sleep. Wearable stage estimates are not clinical measurements.</small><strong>Reading your graph</strong><small>Neutral pill: personal median. Filled pill and ring: tonight. Coloured range: your 10th–90th percentiles. Blue = below your usual range; amber = above; stage colour = within; grey = insufficient history. These colours are descriptive, not health scores. Dashed lines and their numbers: adult descriptive population limits, not age-specific targets. Centred view aligns your medians at zero percentage-point difference.</small><small>{personal?personal.n+" prior nights · "+(personal.matched?"similar sleep duration (±60 min)":"all eligible durations"):"At least seven well-classified prior nights needed."}</small><small>Awake: only observed wake time from 30 minutes after first recorded sleep until the final sleep stage ends. Unknown gaps excluded.</small><small><a href="https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep" target="_blank" rel="noreferrer">NIH sleep stages</a> · <a href={stageReferenceSource} target="_blank" rel="noreferrer">Adult reference source</a></small></div>}
 <svg className="ft-stage-plot" viewBox={"0 0 340 "+(axis+16)} role="img" aria-label={centred?"Sleep stage chart centred on personal medians":"Absolute sleep stage percentages"}>
 {plot.ticks.map(t=><g key={t}>{(prefs.grid||centred&&t===0)&&<line x1={tickX(t)} x2={tickX(t)} y1="1" y2={axis-3} className={centred&&t===0?"ft-stage-centre-line":"ft-stage-grid-line"}/>}<text x={tickX(t)} y={axis+10} textAnchor="middle" className="ft-stage-axis">{centred?(t>0?"+":"")+t:t+"%"}</text></g>)}
 {plot.rows.map((r,i)=>{const y=i*rowHeight,color=valueColor(r),refs=paired(x(r.lo,r),x(r.hi,r)),range=r.usual?paired(x(r.usual.lo,r),x(r.usual.hi,r)):null;
 return <g key={r.key} transform={"translate(0 "+y+")"} aria-label={r.label+" "+num(r.value)+" percent, "+Math.round(r.minutes)+" minutes"}>
 <text x={left} y="12" className="ft-stage-name" style={{fill:r.color}}>{r.label}</text>
 {r.usual&&<g><rect x="148" y="0" width="44" height="17" rx="8.5" className="ft-stage-median-pill"/><text x="170" y="11.8" textAnchor="middle" className="ft-stage-median-text">{num(r.usual.median)}%</text></g>}
 <text x="276" y="12" textAnchor="end" className="ft-stage-minutes">{Math.round(r.minutes)}m</text>
 <rect x="281" y="0" width="47" height="17" rx="8.5" fill={color}/><text x="304.5" y="12" textAnchor="middle" className="ft-stage-today">{num(r.value)}%</text>
 <line x1={left} x2={right} y1="32" y2="32" className="ft-stage-track"/>
 {prefs.population&&<><rect x={x(r.lo,r)} y="23" width={x(r.hi,r)-x(r.lo,r)} height="20" fill={r.color} opacity=".07"/>{[r.lo,r.hi].map((v,j)=><g key={v}><line x1={x(v,r)} x2={x(v,r)} y1="22" y2="44" className="ft-stage-population-line"/>{Math.abs(refs[j]-x(v,r))>1&&<path d={"M"+x(v,r)+" 44 L"+refs[j]+" 47"} className="ft-stage-label-leader"/>}<text x={refs[j]} y="54" textAnchor="middle" className="ft-stage-ref-label">{v}</text></g>)}</>}
 {r.usual&&<><rect x={x(r.usual.lo,r)} y="27" width={Math.max(1,x(r.usual.hi,r)-x(r.usual.lo,r))} height="10" rx="5" fill={r.color} opacity=".62"/>{[r.usual.lo,r.usual.hi].map((v,j)=><g key={j}><circle cx={x(v,r)} cy="32" r="3" fill={r.color}/><text x={range[j]} y="24" textAnchor="middle" className="ft-stage-range-label" style={{fill:r.color}}>{num(v)}</text></g>)}<circle cx={x(r.usual.median,r)} cy="32" r="3.5" fill={r.color} stroke="var(--ft-ui-surface,#1d3348)" strokeWidth="1"/></>}
 <circle cx={x(r.value,r)} cy="32" r="6" fill="var(--ft-ui-surface,#1d3348)" stroke={color} strokeWidth="2"/><circle cx={x(r.value,r)} cy="32" r="2.3" fill={color}/>
 </g>})}
 </svg>
 <AwakePercentage awake={awake}/>
 <div className="ft-stage-chart-options"><label>Population <input type="checkbox" role="switch" checked={prefs.population} onChange={e=>update("population",e.target.checked)}/></label><label>Grid <input type="checkbox" role="switch" checked={prefs.grid} onChange={e=>update("grid",e.target.checked)}/></label></div>
 </div>;
}

const cycleColours={light:stageReference.light.color,deep:stageReference.deep.color,rem:stageReference.rem.color,awake:"#b3a18d",unknown:"#8799ad"};
const cycleNames={light:"Light",deep:"Deep",rem:"REM",awake:"Awake",unknown:"Unknown"};
function CycleComposition({cycles}){
 const [prefs,setPrefs]=useState(()=>cycleChartPrefs(localStorage)),[info,setInfo]=useState(false),[selected,setSelected]=useState(null);
 useEffect(()=>{try{localStorage.setItem(CYCLE_CHART_KEY,JSON.stringify(prefs))}catch{}},[prefs]);
 const update=(key,value)=>setPrefs(p=>({...p,[key]:value})),plot=cyclePlot(cycles);
 if(!plot.rows.length)return <small>No estimated cycles available.</small>;
 const left=12,right=328,width=right-left,x=v=>left+width*v/plot.max,medianX=plot.median==null?null:x(plot.median),pillX=medianX==null?0:Math.max(left+23,Math.min(right-23,medianX));
 const active=plot.rows.find(c=>c.start===selected),fmt=v=>Math.round(v)+"m",stageFmt=v=>v<1?"<1m":fmt(v);
 return <div className="ft-cycle-composition">
 <div className="ft-stage-chart-tools ft-cycle-legend"><div className="ft-cycle-key">{Object.keys(cycleColours).filter(key=>plot.rows.some(c=>c.segments.some(s=>s.key===key))).map(key=><span key={key}><i style={{background:cycleColours[key]}}/>{cycleNames[key]}</span>)}</div><button type="button" className="ft-stage-info" aria-label="Estimated cycles information" aria-expanded={info} onClick={()=>setInfo(v=>!v)}><Info size={19}/></button></div>
 {info&&<div className="ft-stage-info-panel"><strong>Estimated sleep cycles</strong><small>Deep sleep tends to dominate earlier cycles and REM later cycles. All stages contribute throughout the night; there is no fixed healthy cycle count. Median laboratory cycle duration was 96 minutes (<a href="https://pubmed.ncbi.nlm.nih.gov/37914631/" target="_blank" rel="noreferrer">study</a>).</small><small>Bars show total stage durations grouped by stage, not the order of stages within a cycle. All bars share one minute scale. The dashed marker is the median of this night's completed cycles, not a health target. The scale places the median at 80% when longer cycles permit.</small><small>Tap a cycle to see all its stage durations, including narrow segments without labels. Incomplete cycles have uncertain boundaries and are excluded from the median. Wearable stages and cycle boundaries are estimates.</small></div>}
 {prefs.median&&medianX!=null&&<svg className="ft-cycle-axis" viewBox="0 0 340 20" aria-label={"Median completed cycle "+fmt(plot.median)}><line x1={medianX} x2={medianX} y1="16" y2="20" className="ft-stage-population-line"/><rect x={pillX-23} y="1" width="46" height="16" rx="8" className="ft-stage-median-pill"/><text x={pillX} y="12.5" textAnchor="middle" className="ft-stage-median-text">{fmt(plot.median)}</text></svg>}
 {plot.rows.map(c=><button key={c.start} type="button" className="ft-cycle-row" aria-expanded={selected===c.start} aria-label={"Cycle "+c.index+", "+fmt(c.minutes)+(c.complete?"":", incomplete")+". "+c.segments.map(s=>cycleNames[s.key]+" "+stageFmt(s.minutes)).join(", ")} onClick={()=>setSelected(v=>v===c.start?null:c.start)}>
 <div className="ft-cycle-row-heading"><strong>Cycle {c.index}{!c.complete&&<span className="ft-cycle-incomplete"> · incomplete</span>}</strong><b className="ft-cycle-total">{fmt(c.minutes)}</b></div>
 <svg className="ft-cycle-bar" viewBox="0 0 340 21" aria-hidden="true">
 <rect x={left} y="2" width={width} height="17" rx="8.5" className="ft-hd-track"/>
 <defs><clipPath id={"ft-cycle-clip-"+c.start}><rect x={left} y="2" width={x(c.minutes)-left} height="17" rx="8.5"/></clipPath></defs>
 <g clipPath={"url(#ft-cycle-clip-"+c.start+")"}>{c.segments.map(s=><rect key={s.key} x={x(s.start)} y="2" width={Math.max(0,x(s.end)-x(s.start))} height="17" fill={cycleColours[s.key]}/>)}</g>
 {prefs.grid&&plot.ticks.map(t=><line key={t} x1={x(t)} x2={x(t)} y1="0" y2="21" className="ft-cycle-grid-line"/>)}
 {prefs.median&&medianX!=null&&<line x1={medianX} x2={medianX} y1="0" y2="21" className="ft-cycle-median-line"/>}
 {prefs.labels&&c.segments.map(s=>{const text=stageFmt(s.minutes),w=x(s.end)-x(s.start);return w>=text.length*5.6+5?<text key={s.key} x={(x(s.start)+x(s.end))/2} y="13.8" className="ft-cycle-label" textAnchor="middle">{text}</text>:null;})}
 </svg></button>)}
 <svg className="ft-cycle-axis" viewBox="0 0 340 14" aria-label="Minutes">{plot.ticks.map(t=><text key={t} x={x(t)} y="10" textAnchor="middle" className="ft-stage-axis">{t}</text>)}{plot.max-plot.ticks.at(-1)>plot.max*.07&&<text x={right} y="10" textAnchor="middle" className="ft-stage-axis">{Math.round(plot.max)}</text>}</svg>
 {active&&<div className="ft-cycle-detail"><strong>Cycle {active.index}</strong>{active.segments.map(s=><span key={s.key}><i style={{background:cycleColours[s.key]}}/>{cycleNames[s.key]} <b>{stageFmt(s.minutes)}</b></span>)}</div>}
 <div className="ft-stage-chart-options ft-cycle-options">{[["labels","Numbers"],["median","Median"],["grid","Grid"]].map(([key,label])=><label key={key}>{label}<input type="checkbox" role="switch" checked={prefs[key]} onChange={e=>update(key,e.target.checked)}/></label>)}</div>
 </div>;
}
