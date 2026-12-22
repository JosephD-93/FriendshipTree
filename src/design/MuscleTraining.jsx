import {PersonalEmphasisEditor} from "./PersonalExerciseSettings.jsx";
import React,{useMemo,useState} from "react";
import {MUSCLE_GROUPS,MUSCLE_COLOURS,ROLE_LABELS,muscleProfile,muscleTraining,volumeBand} from "./muscleTrainingModel.js";
import {MUSCLE_LAYERS,ANATOMY_ATTACHMENTS} from "./muscleAnatomyLayers.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
import "./MuscleTraining.css";
const round=n=>Number(n.toFixed(2));
const groupLabel=id=>MUSCLE_GROUPS.find(g=>g[0]===id)?.[1]||id;
const palette=n=>MUSCLE_COLOURS[n]||MUSCLE_COLOURS[0];
const regions={
 front:[
 ["shoulders","M42 39 Q29 35 23 53 L28 66 41 57 46 44Z"],
 ["chest","M46 44 Q63 41 73 49 L74 76 Q57 79 42 65Z"],
 ["biceps","M26 69 Q38 59 39 71 L33 105 Q24 113 19 100Z"],
 ["forearms","M18 107 Q26 117 33 110 L25 147 14 153 11 137Z"],
 ["core","M47 78 73 80 73 120 65 137 47 124 40 102Z"],
 ["hipFlexors","M43 126 63 139 71 151 51 154 40 146Z"],
 ["quads","M39 152 Q54 147 71 157 L69 202 59 233 43 228 36 200Z"],
 ["adductors","M71 157 73 201 67 227 60 210Z"],
 ["shin","M44 241 57 239 63 257 58 299 46 302 42 272Z"],
 ["calves","M64 240 69 253 64 292 59 297 60 259Z"]
 ],
 back:[
 ["back","M45 40 73 30 73 64 44 58Z"],
 ["shoulders","M42 39 Q29 35 23 53 L28 66 41 57 46 44Z"],
 ["back","M43 62 73 65 73 120 58 113 43 91Z"],
 ["triceps","M27 69 Q38 59 39 71 L33 105 Q24 113 19 100Z"],
 ["forearms","M18 107 Q26 117 33 110 L25 147 14 153 11 137Z"],
 ["core","M42 111 57 119 73 126 73 137 48 133Z"],
 ["glutes","M43 135 Q55 127 73 138 L73 168 Q54 178 38 160Z"],
 ["hamstrings","M39 169 Q56 178 72 169 L69 208 58 233 43 228 37 199Z"],
 ["adductors","M72 173 73 211 67 230 61 210Z"],
 ["calves","M44 241 Q56 232 67 244 L66 273 57 302 46 301 41 267Z"]
 ]
};
const outline="M74 12 C55 4 48 28 59 36 L51 40 36 40 Q23 42 19 58 L12 102 5 143 9 157 20 160 29 147 40 112 44 129 35 157 34 193 39 232 38 262 43 301 40 314 Q48 321 62 317 L65 305 69 263 71 235 75 216 79 235 81 263 85 305 88 317 Q102 321 110 314 L107 301 112 262 111 232 116 193 115 157 106 129 110 112 121 147 130 160 141 157 145 143 138 102 131 58 Q127 42 114 40 L99 40 91 36 C102 28 95 4 76 12Z";
const headIndex=new Map(MUSCLE_GROUPS.flatMap(([group,,heads])=>heads.map(([id,label])=>[id,{group,label}])));
function DepthMaps({band,headBand,selected,onSelect}){
 const [layer,setLayer]=useState("simple"),[head,setHead]=useState(null),[attachments,setAttachments]=useState(false);
 const select=(group,id)=>{if(head===id&&selected===group){setHead(null);onSelect(group);return}setHead(id);if(selected!==group)onSelect(group)};
 return <><div className="ft-muscle-period ft-muscle-layers">{[["simple","Simple"],["split","Split"],["outer","Outer"],["deep","Deep"]].map(([id,label])=><button type="button" key={id} aria-pressed={layer===id} onClick={()=>{setLayer(id);setHead(null)}}>{label}</button>)}</div>
 <div className="ft-muscle-maps">{["front","back"].map(side=><div key={side}>{layer==="simple"?<BodyMap side={side} band={band} selected={selected} onSelect={onSelect}/>:<AnatomyMap side={side} layer={layer} headBand={headBand} head={head} selected={selected} onSelect={select} attachments={attachments}/>}<small>{side==="front"?"Front":"Back"}</small></div>)}</div>
 {layer!=="simple"&&<label className="ft-muscle-attachment-toggle"><input type="checkbox" checked={attachments} onChange={e=>setAttachments(e.target.checked)}/> Attachments &amp; fibre direction</label>}{attachments&&layer!=="simple"&&<small>Blue = approximate origin region · amber = approximate insertion region. Select an individual muscle for anatomical sites.</small>}{layer==="split"&&<div className="ft-muscle-topline"><small>Left of each figure: superficial</small><small>Right: deeper</small></div>}
 {layer!=="simple"&&<small>Illustrative muscle projections, not exact anatomical boundaries. Grey means no individually mapped exposure.</small>}
 {head&&selected===headIndex.get(head)?.group&&layer!=="simple"&&<div className="ft-muscle-head-focus"><i style={{background:palette(headBand(head))}}/><b>{headIndex.get(head)?.label}</b><button type="button" aria-label="Collapse selected muscle" onClick={()=>{setHead(null);onSelect(selected)}}>−</button></div>}{attachments&&head&&selected===headIndex.get(head)?.group&&layer!=="simple"&&ANATOMY_ATTACHMENTS[head]&&<div className="ft-muscle-attachment-detail"><small><b>Origin:</b> {ANATOMY_ATTACHMENTS[head].origin}</small><small><b>Insertion:</b> {ANATOMY_ATTACHMENTS[head].insertion}</small><small>Markers are schematic projections; attachment points may be obscured by other tissues.</small></div>}
 </>;
}
function AnatomyMap({side,layer,headBand,head,selected,onSelect,attachments}){
 const halves=layer==="split"?[["outer",false],["deep",true]]:[[layer,false],[layer,true]];
 return <svg className="ft-muscle-body" viewBox="0 0 150 326" aria-label={side+" "+layer+" anatomy"}>
 <path d={outline} fill="#68727e" opacity=".48" stroke="#9aa4ad" strokeWidth=".8"/>
 {halves.map(([depth,mirror])=><g key={depth+String(mirror)} transform={mirror?"translate(150 0) scale(-1 1)":undefined}>{MUSCLE_LAYERS[side][depth].map(([id,path])=>{const info=headIndex.get(id);if(!info)return null;const active=head===id&&selected===info.group,choose=()=>onSelect(info.group,id);return <path key={id} d={path} fill={palette(headBand(id))} stroke={active?"#fff":"#27313b"} strokeWidth={active?2:1} strokeLinejoin="round" role="button" tabIndex="0" aria-label={info.label} onClick={choose} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose()}}} style={{cursor:"pointer"}}><title>{info.label}</title></path>})}</g>)}
 {attachments&&head&&ANATOMY_ATTACHMENTS[head]?.side===side&&halves.filter(([depth])=>depth===ANATOMY_ATTACHMENTS[head].layer).map(([depth,mirror])=>{const a=ANATOMY_ATTACHMENTS[head];return <g key={"attachment"+mirror} transform={mirror?"translate(150 0) scale(-1 1)":undefined} pointerEvents="none">{a.fibres.map((d,i)=><path key={i} d={d} fill="none" stroke="#fff" strokeWidth=".7" opacity=".8"/>)}{a.o.map(([x,y],i)=><circle key={"o"+i} cx={x} cy={y} r="2" fill="#66b8f2" stroke="#24313b" strokeWidth=".5"/>)}{a.i.map(([x,y],i)=><circle key={"i"+i} cx={x} cy={y} r="2" fill="#f7bf6d" stroke="#24313b" strokeWidth=".5"/>)}</g>})}<path d="M75 38 V215" stroke="#a3aab1" strokeWidth=".7" opacity=".6" pointerEvents="none"/>
 </svg>
}
function BodyMap({side,band,selected,onSelect}){
 const interact=id=>e=>{if(e.type==="click"||e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(id)}};
 return <svg className="ft-muscle-body" viewBox="0 0 150 326" aria-label={side==="front"?"Front muscle group map":"Back muscle group map"}>
 <path d={outline} fill="#68727e" opacity=".48" stroke="#9aa4ad" strokeWidth=".8"/>
 {regions[side].map(([id,path],i)=><g key={id+i} role="button" tabIndex="0" aria-label={groupLabel(id)+" · "+(selected===id?"collapse":"show muscle detail")} onClick={interact(id)} onKeyDown={interact(id)} style={{cursor:"pointer"}}><path d={path} fill={palette(band(id))} stroke={selected===id?"#fff":"#27313b"} strokeWidth={selected===id?1.8:1.1} strokeLinejoin="round"/><path d={path} transform="translate(150 0) scale(-1 1)" fill={palette(band(id))} stroke={selected===id?"#fff":"#27313b"} strokeWidth={selected===id?1.8:1.1} strokeLinejoin="round"/><title>{groupLabel(id)}</title></g>)}
 <path d="M75 40 V134 M75 174 V213" stroke="#35414a" strokeWidth="1" opacity=".7" pointerEvents="none"/>
 </svg>
}
function Legend({weekly=false}){return <div className="ft-muscle-legend" aria-label="Colour scale">{MUSCLE_COLOURS.slice(1).map((c,i)=><div key={c}><i style={{background:c}}/><small>{ROLE_LABELS[i+1]}</small></div>)}{weekly&&<small className="ft-muscle-key-note">Grey = no mapped exposure</small>}</div>}
function SelectedMuscle({selected,headScore,headBand,weekly,onSelect}){const group=MUSCLE_GROUPS.find(g=>g[0]===selected);if(!group)return null;const [id,label,heads]=group;return <section className="ft-muscle-selected"><button type="button" className="ft-muscle-group" aria-expanded="true" onClick={()=>onSelect(id)}><i style={{background:"currentColor"}}/><b>{label} · detail</b><small>Collapse</small><span>−</span></button><div className="ft-muscle-heads">{heads.map(([key,name])=>{const n=headScore(key);return <div key={key}><i style={{background:palette(headBand(key))}}/><span>{name}</span><small>{n===undefined?"Not individually mapped":weekly?round(n)+" sets":ROLE_LABELS[n]}</small></div>})}</div><small>Individual muscles overlap in their contribution; do not add head scores together. Use the Split or Deep view for individually mapped deeper muscles.</small></section>}
function GroupRows({score,headScore,band,headBand,selected,onSelect,weekly=false}){
 return <div className="ft-muscle-groups">{MUSCLE_GROUPS.map(([id,label,heads])=>{const value=score(id),open=selected===id;return <React.Fragment key={id}><button className="ft-muscle-group" type="button" aria-expanded={open} onClick={()=>onSelect(id)}><i style={{background:palette(band(id))}}/><b>{label}</b><small>{weekly?round(value)+" weighted sets":ROLE_LABELS[value||0]}</small><span aria-hidden="true">{open?"−":"+"}</span></button></React.Fragment>})}</div>
}
export function ExerciseMuscleDetail({name,variant,emphasis,onEmphasisChange,disabled=false}){
 const profile=muscleProfile(name,variant,emphasis),[selected,setSelected]=useState(null);
 const toggle=id=>setSelected(old=>old===id?null:id);
 if(!profile)return <small>No muscle model for this exercise yet. It will remain unclassified.</small>;
 const band=id=>profile.roles[id]||0;
 return <section className="ft-muscle-panel" aria-label={"Muscles used in "+name}><div className="ft-muscle-topline"><b>{profile.pattern}</b><small>{profile.personalEmphasis?"Personal estimate":"Estimated involvement"}</small></div><DepthMaps band={band} headBand={id=>profile.detail[id]||0} selected={selected} onSelect={toggle}/><Legend/>{onEmphasisChange&&<PersonalEmphasisEditor name={name} variant={variant} emphasis={emphasis} selectedGroup={selected} onChange={onEmphasisChange} disabled={disabled}/>}<SelectedMuscle selected={selected} headScore={id=>profile.detail[id]} headBand={id=>profile.detail[id]||0} onSelect={toggle}/><GroupRows score={band} headScore={id=>profile.detail[id]} band={band} headBand={id=>profile.detail[id]||0} selected={selected} onSelect={toggle}/>{profile.changes?.length>0&&<details><summary>Why the emphasis changes</summary>{profile.changes.map(t=><small key={t}>{t}</small>)}</details>}<small>Qualitative anatomical roles, not percentages or measured exertion.</small></section>
}
export default function MuscleTraining({rows,day}){
 const [period,setPeriod]=useState("week"),[mode,setMode]=useState("working"),[target,setTarget]=useState(10),[selected,setSelected]=useState(null),[showInfo,setShowInfo]=useState(false);
 const weekDay=(new Date(day+"T12:00:00").getDay()+6)%7,days=period==="week"?weekDay+1:period==="today"?1:Number(period),from=shiftExerciseDay(day,1-days);
 const results=useMemo(()=>muscleTraining(rows,{from,to:day,mode}),[rows,from,day,mode]);
 // The weekly reference stays fixed during a calendar week; 30-day view scales to duration.
 const goal=period==="30"?target*30/7:target;
 const score=id=>results.groups[id]?.sets||0,band=id=>volumeBand(score(id),goal),headBand=id=>volumeBand(results.heads[id]||0,goal),toggle=id=>setSelected(old=>old===id?null:id);
 const low=MUSCLE_GROUPS.filter(([id])=>score(id)<goal*.25);
 const recent=useMemo(()=>muscleTraining(rows,{from:shiftExerciseDay(day,-1),to:day,mode}),[rows,day,mode]);
 return <section className="ft-muscle-panel" aria-label="Muscles worked">
 <div className="ft-muscle-topline"><strong>Muscles worked</strong><button type="button" aria-label="Muscle model information" onClick={()=>setShowInfo(v=>!v)}>ⓘ</button></div>
 <div className="ft-muscle-period">{[["today","Today"],["week","This week"],["7","7 days"],["30","30 days"]].map(([id,label])=><button type="button" key={id} aria-pressed={period===id} onClick={()=>setPeriod(id)}>{label}</button>)}</div>
 <details><summary>Filter sets</summary><div className="ft-muscle-period ft-muscle-effort-modes">{[["all","All sets"],["working","Working sets"],["demanding","Demanding"]].map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}</div></details>
 <div className="ft-muscle-topline"><small>{from} – {day}</small><small>{results.mapped}/{results.total} included sets mapped</small></div>
 {results.personalized>0&&<small>{results.personalized} included sets use recorded personal emphasis adjustments.</small>}<small>{results.recorded} recorded · {results.warmup} warm-up · {results.technique} technique · {results.unclassified} unclassified</small>
 <small>{results.rated} non-practice sets rated · {results.demanding} demanding · {results.lighter} lighter</small>
 {mode==="working"&&results.unclassified>0&&<small>Unclassified sets are included provisionally; no effort rating is assumed.</small>}
 {mode==="demanding"&&<small>Only hard and maximum-effort non-practice sets, including earlier demanding ratings. Unrated sets are omitted, not assumed easy.</small>}
 <DepthMaps band={band} headBand={headBand} selected={selected} onSelect={toggle}/><Legend weekly/>
 <label className="ft-muscle-target">Weekly colour reference <select value={target} onChange={e=>setTarget(Number(e.target.value))}>{[5,8,10,12,15,20].map(n=><option key={n} value={n}>{n} weighted sets</option>)}</select></label>
 {showInfo&&<div className="ft-muscle-explanation"><small>Direct roles count 1, indirect roles 0.5, stabilising roles 0.25 per completed set. The 0.25 is an app-specific approximation; these values do not measure effort, muscle growth, fatigue or strength. All sets shows every completed set; Working excludes marked warm-ups and technique sets but includes unclassified history. Demanding filters to explicitly rated hard/maximum effort (legacy RIR 0–3 or RPE 7–10); these are descriptive categories, not physiological stimulus multipliers. <a href="https://pubmed.ncbi.nlm.nih.gov/38970765/">Proximity-to-failure evidence</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/">ACSM guidance</a>. The weekly colour reference is a display setting, not a prescription. <a href="https://pubmed.ncbi.nlm.nih.gov/41343037/">Fractional-set research</a> · <a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/11-chapter-review">Anatomy reference</a>.</small></div>}
 <SelectedMuscle selected={selected} headScore={id=>results.heads[id]} headBand={headBand} weekly onSelect={toggle}/><GroupRows score={score} headScore={id=>results.heads[id]} band={band} headBand={headBand} selected={selected} onSelect={toggle} weekly/>
 <div className="ft-muscle-topline"><b>Training variety</b><small>{results.exerciseCount} exercises · {results.groupCount}/{MUSCLE_GROUPS.length} groups</small></div>
 <div className="ft-muscle-patterns">{Object.entries(results.patterns).sort((a,b)=>b[1]-a[1]).map(([name,n])=><div key={name}><span>{name}</span><i><i style={{width:100*n/Math.max(1,results.mapped)+"%"}}/></i><b>{n}</b></div>)}</div>
 {results.mapped>0&&low.length>0&&<details><summary>Lower recorded exposure · {low.length} groups</summary><small>{low.map(g=>g[1]).join(", ")}. This does not establish a weakness or imply that all groups need equal volume.</small></details>}
 {results.unknown.length>0&&<details><summary>Unmapped exercises · {results.unknown.length}</summary>{results.unknown.map(x=><div key={x.name}>{x.name} · {x.sets} sets</div>)}</details>}
 {!results.total&&<small>No sets match this view for the selected period.</small>}
 <details><summary>Recent exposure · last 2 calendar days</summary>{MUSCLE_GROUPS.filter(([id])=>recent.groups[id]?.sets>0).sort((a,b)=>recent.groups[b[0]].sets-recent.groups[a[0]].sets).map(([id,label])=><div className="ft-muscle-topline" key={id}><span>{label}</span><b>{round(recent.groups[id].sets)} weighted sets</b></div>)}{!recent.mapped&&<small>No mapped sets in this period.</small>}<small>Recent training is not a measurement of fatigue or recovery.</small></details><small>Estimates use completed gym sets only. Other activities and unrecorded training are not included.</small>
 </section>
}
