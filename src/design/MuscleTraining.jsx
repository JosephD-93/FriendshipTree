import TrainingBalance from "./TrainingBalance.jsx";
import {SkeletonUnderlay,MuscleRelief,muscleMaterial} from "./SkeletalUnderlay.jsx";
import {LATERAL_OUTLINE,LATERAL_ARM,LATERAL_LAYERS,LATERAL_TENDONS,LATERAL_VIEWS,lateralLocation} from "./lateralAnatomy.js";
import {PersonalEmphasisEditor} from "./PersonalExerciseSettings.jsx";
import React,{lazy,Suspense,useEffect,useId,useMemo,useState} from "react";
import {MUSCLE_GROUPS,MUSCLE_COLOURS,ROLE_LABELS,muscleProfile,muscleTraining,volumeBand} from "./muscleTrainingModel.js";
import {MUSCLE_LAYERS,ANATOMY_ATTACHMENTS,ANATOMY_FIBRES,ANATOMY_TENDONS,ANATOMY_VIEWS,anatomyViewForGroup,anatomyLocation} from "./muscleAnatomyLayers.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
import {preferredFocusGroup} from "./anatomyRegionalFocus.js";
import "./MuscleTraining.css";
import FunctionalTraining,{ExerciseBenefits} from "./FunctionalTraining.jsx";
const RenderedAnatomyView=lazy(()=>import("./RenderedAnatomyView.jsx"));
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
const outline="M75 5 C64 5 59 12 59 23 Q59 31 64 36 L63 39 Q49 38 39 40 C29 40 22 45 19 57 Q17 70 15 84 L12 102 Q8 117 6 133 L4 147 Q4 154 8 157 L10 161 Q15 163 19 158 L25 147 Q33 128 38 111 L42 94 Q43 115 46 128 Q38 143 36 158 Q32 181 36 205 L40 232 Q37 249 40 269 L45 300 L41 310 Q38 317 46 319 L60 319 Q65 317 65 309 L67 280 Q70 257 71 235 L75 211 L79 235 Q80 257 83 280 L85 309 Q85 317 90 319 L104 319 Q112 317 109 310 L105 300 L110 269 Q113 249 110 232 L114 205 Q118 181 114 158 Q112 143 104 128 Q107 115 108 94 L112 111 Q117 128 125 147 L131 158 Q135 163 140 161 L142 157 Q146 154 146 147 L144 133 Q142 117 138 102 L135 84 Q133 70 131 57 C128 45 121 40 111 40 Q101 38 87 39 L86 36 Q91 31 91 23 C91 12 86 5 75 5Z";
const headIndex=new Map(MUSCLE_GROUPS.flatMap(([group,,heads])=>heads.map(([id,label])=>[id,{group,label}])));

const anatomyLayers=[["simple","Simple"],["split","Split"],["outer","Outer"],["deep","Deep"],["rendered","Rendered"]];
function AnatomyLayerIcon({layer}){
 const body="M12 3a2 2 0 1 0 0 .01M9 8h6l3 4-2 2-1-2v5l2 5h-3l-2-5-2 5H7l2-5v-5l-1 2-2-2z";
 return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{layer==="rendered"?<><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z M4 7.5l8 4.5 8-4.5M12 12v9"/><path d="m8 5.3 8 4.5" strokeDasharray="2 2"/></>:<><circle cx="12" cy="4" r="2"/><path d="M9 8h6l3 4-2 2-1-2v5l2 5h-3l-2-5-2 5H7l2-5v-5l-1 2-2-2z"/>{layer==="split"&&<path d="M12 8v9M13 9l2 2M13 12l2 2M13 15l2 2" strokeDasharray="1 1"/>}{layer==="outer"&&<path d="M9 9l2 2-2 3m6-5-2 2 2 3M10 15l2-2 2 2"/>}{layer==="deep"&&<path d="M12 8v9m-2-7 2 1 2-1m-4 3 2 1 2-1m-3 4-1 4m3-4 1 4"/>}</>}</svg>;
}

function DepthMaps({band,headBand,selected,onSelect,inspect,onInspect,autoFocus=false,colours=MUSCLE_COLOURS}){
 const autoGroup=autoFocus?preferredFocusGroup(band):"full";
 const [layer,setLayer]=useState("simple"),[attachments,setAttachments]=useState(false),[info,setInfo]=useState(false),[view,setView]=useState(()=>anatomyViewForGroup(autoGroup)),[orientation,setOrientation]=useState("pair"),[facing,setFacing]=useState("left"),[skeleton,setSkeleton]=useState(true),[tendons,setTendons]=useState(true);
 const head=inspect?.id||null;
 useEffect(()=>{if(!inspect?.fromList||layer==="rendered")return;const loc=anatomyLocation(inspect.id);if(!loc)return;setLayer(loc.layer);setView(anatomyViewForGroup(headIndex.get(inspect.id)?.group));if(orientation==="side"){const depth=lateralLocation(inspect.id);if(depth)setLayer(depth);else setOrientation("pair");}},[inspect]);
 const currentView=layer==="simple"?"full":view,focusView=anatomyViewForGroup(selected||autoGroup),activeHead=head&&selected===headIndex.get(head)?.group?head:null;
 const select=(group,id)=>onInspect(group,id,false);
 return <><div className="ft-anatomy-layer-switch"><small>{anatomyLayers.find(([id])=>id===layer)?.[1]} model</small><button type="button" className="ft-anatomy-layer-square" title="Tap to change anatomy model" aria-label={anatomyLayers.find(([id])=>id===layer)?.[1]+" model; tap for "+anatomyLayers[(anatomyLayers.findIndex(([id])=>id===layer)+1)%anatomyLayers.length][1]} onClick={()=>{const id=anatomyLayers[(anatomyLayers.findIndex(([id])=>id===layer)+1)%anatomyLayers.length][0];setLayer(id);if(id==="simple"||id==="split")setOrientation("pair");onInspect(selected,null,false)}}><AnatomyLayerIcon layer={layer}/></button></div>
 {layer==="rendered"?<Suspense fallback={<small>Opening rendered anatomy…</small>}><RenderedAnatomyView headBand={headBand} head={activeHead} selected={selected} onSelect={select} autoGroup={autoGroup} colours={colours}/></Suspense>:<>{layer!=="simple"&&<div className="ft-anatomy-orientation"><button type="button" aria-pressed={orientation==="pair"} onClick={()=>setOrientation("pair")}>Front / back</button><button type="button" aria-pressed={orientation==="side"} onClick={()=>{setOrientation("side");if(layer==="split")setLayer("outer");if(activeHead){const depth=lateralLocation(activeHead);if(depth)setLayer(depth);else onInspect(selected,null,false)}}}>Side</button>{orientation==="side"&&<button type="button" aria-label="Reverse side view" onClick={()=>setFacing(v=>v==="left"?"right":"left")}>⇄</button>}</div>}
 {layer!=="simple"&&<div className="ft-anatomy-view-tools"><label><span>View</span><select aria-label="Anatomy view" value={view} onChange={e=>setView(e.target.value)}>{Object.entries(ANATOMY_VIEWS).map(([id,v])=><option key={id} value={id}>{v.label}</option>)}</select></label>{(selected||autoGroup!=="full")&&view!==focusView&&<button type="button" onClick={()=>setView(focusView)}>Focus {groupLabel(selected||autoGroup).toLowerCase()}</button>}{view!=="full"&&<button type="button" aria-label="Restore full body" onClick={()=>setView("full")}>Full body</button>}</div>}
 {orientation==="side"&&layer!=="simple"?<div className={"ft-muscle-lateral"+(currentView!=="full"?" ft-muscle-lateral-closeup":"")}><LateralMap layer={layer} headBand={headBand} head={activeHead} selected={selected} onSelect={select} attachments={attachments} view={currentView} facing={facing} skeleton={skeleton} tendons={tendons} colours={colours}/><small>Side · {layer==="deep"?"deeper structures":"superficial"}</small></div>:<div className={"ft-muscle-maps"+(currentView!=="full"?" ft-muscle-closeup":"")}>{["front","back"].map(side=><div key={side}>{layer==="simple"?<BodyMap side={side} band={band} selected={selected} onSelect={onSelect} colours={colours}/>:<AnatomyMap side={side} layer={layer} headBand={headBand} head={activeHead} selected={selected} onSelect={select} attachments={attachments} view={currentView} skeleton={skeleton} tendons={tendons} colours={colours}/>}<small>{side==="front"?"Front":"Back"}</small></div>)}</div>}
 {layer!=="simple"&&<div className="ft-anatomy-material-controls"><label><input type="checkbox" checked={skeleton} onChange={e=>setSkeleton(e.target.checked)}/> Skeleton</label><label><input type="checkbox" checked={tendons} onChange={e=>setTendons(e.target.checked)}/> Tendons</label></div>}{layer!=="simple"&&<label className="ft-muscle-attachment-toggle"><input type="checkbox" checked={attachments} onChange={e=>setAttachments(e.target.checked)}/> Attachments &amp; fibre direction</label>}{attachments&&layer!=="simple"&&<small>Blue = approximate origin region · amber = approximate insertion region. Select an individual muscle for anatomical sites.</small>}{layer==="split"&&<div className="ft-muscle-topline"><small>Left of each figure: superficial</small><small>Right: deeper</small></div>}
 {layer!=="simple"&&<div className="ft-muscle-map-info"><button type="button" aria-label="Anatomy information" aria-expanded={info} onClick={()=>setInfo(v=>!v)}>ⓘ</button>{info&&<small>Illustrative anatomy, not exact boundaries. Translucent grey = no mapped involvement. Skeleton, fibres and tendon projections are schematic.</small>}</div>}
 </>}{head&&selected===headIndex.get(head)?.group&&layer!=="simple"&&<div className="ft-muscle-head-focus"><i style={{background:colours[headBand(head)]||colours[0]}}/><b>{headIndex.get(head)?.label}</b>{ANATOMY_ATTACHMENTS[head]&&!attachments&&<button className="ft-anatomy-attachment-action" type="button" onClick={()=>setAttachments(true)}>Attachments</button>}<button type="button" aria-label="Collapse selected muscle" onClick={()=>{onInspect(selected,null,false)}}>−</button></div>}{attachments&&activeHead&&layer!=="simple"&&ANATOMY_ATTACHMENTS[activeHead]&&<div className="ft-muscle-attachment-detail"><small><b>Origin:</b> {ANATOMY_ATTACHMENTS[head].origin}</small><small><b>Insertion:</b> {ANATOMY_ATTACHMENTS[head].insertion}</small><small>Representative projections; some attachment sites are hidden or outside this close-up.</small></div>}
 </>;
}
function LateralMap({layer,headBand,head,selected,onSelect,attachments,view,facing,skeleton=true,tendons=true,colours=MUSCLE_COLOURS}){
 const depth=layer==="deep"?"deep":"outer",shapes=LATERAL_LAYERS[depth],uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const [x,y,w,h]=(LATERAL_VIEWS[view]||LATERAL_VIEWS.full).split(" ").map(Number),mirror=facing==="right";
 const focus=shapes.find(m=>m.id===head&&selected===headIndex.get(m.id)?.group);
 return <svg className="ft-muscle-body ft-muscle-anatomy ft-lateral-body" viewBox={[mirror?150-x-w:x,y,w,h].join(" ")} aria-label={"Side "+depth+" anatomy, facing "+facing}>
 <defs><MuscleRelief id={uid+"side"}/>{shapes.map(m=><clipPath id={uid+m.id} key={m.id}><path d={m.d}/></clipPath>)}</defs>
 <g transform={mirror?"translate(150 0) scale(-1 1)":undefined}>
 <path d={LATERAL_OUTLINE} fill="#68727e" opacity=".09" stroke="#9aa4ad" strokeWidth=".65"/><path d={LATERAL_ARM} fill="#68727e" opacity=".55" stroke="#9aa4ad" strokeWidth=".65"/>
 {skeleton&&<SkeletonUnderlay side="side" uid={uid}/>} {tendons&&LATERAL_TENDONS.map((d,i)=><path d={d} key={i} fill="#c3cbd0" opacity=".65" pointerEvents="none"/>)}
 {shapes.map(m=>{const info=headIndex.get(m.id);if(!info)return null;const choose=()=>onSelect(info.group,m.id);return <g key={m.id} className="ft-muscle-hit" role="button" tabIndex="0" aria-label={info.label} aria-pressed={focus?.id===m.id} onClick={choose} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose()}}}><path className="ft-muscle-contour" d={m.d} {...muscleMaterial(headBand(m.id),(colours[headBand(m.id)]||colours[0]))}/><path d={m.d} fill={"url(#"+uid+"side)"} opacity={headBand(m.id)>0?1:.2} pointerEvents="none"/><g clipPath={"url(#"+uid+m.id+")"} pointerEvents="none">{m.fibres.map((d,i)=><path key={i} d={d} fill="none" stroke="#e2e8ee" opacity={headBand(m.id)>0?.35:.19} strokeWidth=".65" strokeLinecap="round"/>)}</g><path className="ft-muscle-focus-contour" d={m.d} fill="none" stroke="transparent" strokeWidth="1.7" pointerEvents="none"/><title>{info.label}</title></g>})}
 {focus&&<path className="ft-muscle-selection" d={focus.d} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" pointerEvents="none"/>}
 {attachments&&focus&&<g pointerEvents="none">{focus.fibres.map((d,i)=><path key={i} d={d} fill="none" stroke="#fff" strokeWidth=".7" opacity=".8"/>)}{focus.o.map(([x,y],i)=><circle key={"o"+i} cx={x} cy={y} r="2" fill="#66b8f2" stroke="#24313b" strokeWidth=".5"/>)}{focus.i.map(([x,y],i)=><circle key={"i"+i} cx={x} cy={y} r="2" fill="#f7bf6d" stroke="#24313b" strokeWidth=".5"/>)}</g>}
 </g></svg>
}
function AnatomyMap({side,layer,headBand,head,selected,onSelect,attachments,view="full",skeleton=true,tendons=true,colours=MUSCLE_COLOURS}){
 const halves=layer==="split"?[["outer",false],["deep",true]]:[[layer,false],[layer,true]],uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 return <svg className="ft-muscle-body ft-muscle-anatomy" viewBox={ANATOMY_VIEWS[view]?.viewBox||ANATOMY_VIEWS.full.viewBox} aria-label={side+" "+layer+" anatomy"}>
 <defs><MuscleRelief id={uid+"relief"}/>
 {halves.flatMap(([depth,mirror],half)=>MUSCLE_LAYERS[side][depth].map(([id,d],i)=><clipPath key={half+"-"+i} id={uid+"clip"+half+"-"+i}><path d={d}/></clipPath>))}</defs>
 <path d={outline} fill="#68727e" opacity=".09" stroke="#9aa4ad" strokeWidth=".65"/>
 {skeleton&&<SkeletonUnderlay side={side} uid={uid}/>} {halves.map(([depth,mirror],half)=><g key={depth+String(mirror)} transform={mirror?"translate(150 0) scale(-1 1)":undefined}>
 {tendons&&ANATOMY_TENDONS[side].map((d,i)=><path key={"t"+i} d={d} fill="#c3cbd0" opacity=".65" pointerEvents="none"/>)}
 {MUSCLE_LAYERS[side][depth].map(([id,path],i)=>{const info=headIndex.get(id);if(!info)return null;const active=head===id&&selected===info.group,choose=()=>onSelect(info.group,id),fibres=ANATOMY_FIBRES[id]||ANATOMY_ATTACHMENTS[id]?.fibres||[];return <g key={id+"-"+i} className="ft-muscle-hit" role="button" tabIndex="0" aria-label={info.label} aria-pressed={active} onClick={choose} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose()}}}>
 <path className="ft-muscle-contour" d={path} {...muscleMaterial(headBand(id),(colours[headBand(id)]||colours[0])))}/>
 <path d={path} fill={"url(#"+uid+"relief)"} opacity={headBand(id)>0?1:.2} pointerEvents="none"/>
 <g clipPath={"url(#"+uid+"clip"+half+"-"+i+")"} pointerEvents="none">{fibres.map((d,j)=><path key={j} d={d} fill="none" stroke="#e2e8ee" strokeWidth=".65" opacity={headBand(id)>0?.35:.19} strokeLinecap="round"/>)}</g>
 <path className="ft-muscle-focus-contour" d={path} fill="none" stroke="transparent" strokeWidth="1.7" strokeLinejoin="round" pointerEvents="none"/><title>{info.label}</title></g>})}
 {MUSCLE_LAYERS[side][depth].filter(([id])=>id===head&&selected===headIndex.get(id)?.group).map(([id,d])=><path key={"selected-"+id} className="ft-muscle-selection" d={d} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" pointerEvents="none"/>)}
 </g>)}
 {attachments&&head&&ANATOMY_ATTACHMENTS[head]?.side===side&&halves.filter(([depth])=>depth===ANATOMY_ATTACHMENTS[head].layer).map(([depth,mirror])=>{const a=ANATOMY_ATTACHMENTS[head];return <g key={"attachment"+mirror} transform={mirror?"translate(150 0) scale(-1 1)":undefined} pointerEvents="none">{a.fibres.map((d,i)=><path key={i} d={d} fill="none" stroke="#fff" strokeWidth=".7" opacity=".8"/>)}{a.o.map(([x,y],i)=><circle key={"o"+i} cx={x} cy={y} r="2" fill="#66b8f2" stroke="#24313b" strokeWidth=".5"/>)}{a.i.map(([x,y],i)=><circle key={"i"+i} cx={x} cy={y} r="2" fill="#f7bf6d" stroke="#24313b" strokeWidth=".5"/>)}</g>})}<path d="M75 39 V132 M75 174 V210" stroke="#a3aab1" strokeWidth=".5" opacity=".45" pointerEvents="none"/>
 </svg>
}
function BodyMap({side,band,selected,onSelect,colours=MUSCLE_COLOURS}){
 const interact=id=>e=>{if(e.type==="click"||e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(id)}};
 return <svg className="ft-muscle-body" viewBox="0 0 150 326" aria-label={side==="front"?"Front muscle group map":"Back muscle group map"}>
 <path d={outline} fill="#68727e" opacity=".48" stroke="#9aa4ad" strokeWidth=".8"/>
 {regions[side].map(([id,path],i)=><g key={id+i} className="ft-muscle-hit" role="button" tabIndex="0" aria-label={groupLabel(id)+" · "+(selected===id?"collapse":"show muscle detail")} onClick={interact(id)} onKeyDown={interact(id)} style={{cursor:"pointer"}}><path className="ft-muscle-contour" d={path} fill={colours[band(id)]||colours[0]} stroke={selected===id?"#fff":"#27313b"} strokeWidth={selected===id?1.8:1.1} strokeLinejoin="round"/><path className="ft-muscle-contour" d={path} transform="translate(150 0) scale(-1 1)" fill={colours[band(id)]||colours[0]} stroke={selected===id?"#fff":"#27313b"} strokeWidth={selected===id?1.8:1.1} strokeLinejoin="round"/><title>{groupLabel(id)}</title></g>)}
 <path d="M75 40 V134 M75 174 V213" stroke="#35414a" strokeWidth="1" opacity=".7" pointerEvents="none"/>
 </svg>
}
function Legend({weekly=false}){return <div className="ft-muscle-legend" aria-label="Colour scale">{MUSCLE_COLOURS.slice(1).map((c,i)=><div key={c}><i style={{background:c}}/><small>{["Very low","Low","Medium","High","Very high"][i]}</small></div>)}{weekly&&<small className="ft-muscle-key-note">Grey = no mapped exposure</small>}</div>}
function MuscleHeads({group,headScore,headBand,weekly=false,inspect,onInspect}){
 const heads=group[2].filter(([id])=>(headScore(id)||0)>0).sort((a,b)=>(headScore(b[0])||0)-(headScore(a[0])||0));
 return <div className="ft-muscle-heads">{heads.length?heads.map(([id,name])=><button type="button" className="ft-muscle-head-row" key={id} aria-pressed={inspect?.id===id} onClick={()=>onInspect(group[0],id,true)}><i style={{background:palette(headBand(id))}}/><span>{name}</span><small>{weekly?round(headScore(id))+" sets":ROLE_LABELS[headScore(id)]}</small></button>):<small>No individual muscle involvement mapped.</small>}</div>
}
function GroupRows({score,headScore,band,headBand,selected,onSelect,weekly=false,inspect,onInspect}){
 const visible=MUSCLE_GROUPS.filter(([id])=>score(id)>0||id===selected).sort((a,b)=>score(b[0])-score(a[0]));
 return <div className="ft-muscle-groups">{visible.map(group=>{const [id,label]=group,value=score(id),open=selected===id;return <React.Fragment key={id}><button className="ft-muscle-group" type="button" aria-expanded={open} onClick={()=>onSelect(id)}><i style={{background:palette(band(id))}}/><b>{label}</b><small>{weekly?round(value)+" sets":ROLE_LABELS[value||0]}</small><span aria-hidden="true">{open?"−":"+"}</span></button>{open&&<MuscleHeads group={group} headScore={headScore} headBand={headBand} weekly={weekly} inspect={inspect} onInspect={onInspect}/>}</React.Fragment>})}</div>
}
function useMuscleSelection(){
 const [selected,setSelected]=useState(null),[inspect,setInspect]=useState(null);
 const toggle=id=>{setSelected(old=>old===id?null:id);setInspect(null)};
 const onInspect=(group,id,fromList)=>{if(!id){setInspect(null);return;}setSelected(group);setInspect(old=>old?.id===id?null:{id,fromList});};
 return {selected,inspect,toggle,onInspect};
}
export function WorkoutMuscleMap({groups,heads,ratings={},colours}){
 const {selected,inspect,toggle,onInspect}=useMuscleSelection();
 const groupMap=new Map(groups.map(g=>[g.id,g.level])),headMap=new Map(heads.map(g=>[g.id,g.level]));
 const band=id=>Number.isInteger(ratings[id])&&ratings[id]>=1&&ratings[id]<=5?ratings[id]:groupMap.get(id)||0;
 // Head demand is mapped separately; a whole-group personal rating does not invent a rating for every head.
 const headBand=id=>headMap.get(id)||0;
 return <DepthMaps band={band} headBand={headBand} selected={selected} onSelect={toggle} inspect={inspect} onInspect={onInspect} colours={colours}/>;
}
export function ExerciseMuscleDetail({name,variant,emphasis,onEmphasisChange,disabled=false,onCollapse,viewMode="both"}){
 const profile=muscleProfile(name,variant,emphasis),{selected,inspect,toggle,onInspect}=useMuscleSelection(),[info,setInfo]=useState(false);
 if(!profile)return <><small>No muscle model for this exercise yet. It will remain unclassified.</small><ExerciseBenefits name={name} variant={variant}/></>;
 const band=id=>profile.roles[id]||0;
 return <section className="ft-muscle-panel" aria-label={"Muscles used in "+name}><div className="ft-muscle-topline"><b>{profile.pattern}</b><div className="ft-muscle-heading-actions"><button type="button" className="ft-muscle-info-toggle" aria-label="About muscle involvement" aria-expanded={info} onClick={()=>setInfo(v=>!v)}>Muscle involvement*</button>{onCollapse&&<button type="button" className="ft-muscle-collapse" aria-label="Collapse muscle details" onClick={onCollapse}>−</button>}</div></div>{info&&<small>*Qualitative estimates{profile.personalEmphasis?" with your personal adjustments":""}, not measured activation or exertion. Grey indicates no mapped involvement.</small>}{viewMode!=="figure"&&<ExerciseBenefits name={name} variant={variant}/>}{viewMode!=="list"&&<><DepthMaps band={band} headBand={id=>profile.detail[id]||0} selected={selected} onSelect={toggle} inspect={inspect} onInspect={onInspect} autoFocus/><Legend/></>}{viewMode!=="figure"&&onEmphasisChange&&<PersonalEmphasisEditor name={name} variant={variant} emphasis={emphasis} selectedGroup={selected} onChange={onEmphasisChange} disabled={disabled}/>}{viewMode!=="figure"&&<GroupRows score={band} headScore={id=>profile.detail[id]} band={band} headBand={id=>profile.detail[id]||0} selected={selected} onSelect={toggle} inspect={inspect} onInspect={onInspect}/>}{viewMode!=="figure"&&profile.changes?.length>0&&<details><summary>Why the emphasis changes</summary>{profile.changes.map(t=><small key={t}>{t}</small>)}</details>}{onCollapse&&<button className="ft-muscle-collapse-footer" type="button" onClick={onCollapse}>Collapse muscle details <span aria-hidden="true">⌃</span></button>}</section>
}
export default function MuscleTraining({rows,day}){
 const [period,setPeriod]=useState("week"),[mode,setMode]=useState("working"),[target,setTarget]=useState(10),[showInfo,setShowInfo]=useState(false);
 const {selected,inspect,toggle,onInspect}=useMuscleSelection();
 const weekDay=(new Date(day+"T12:00:00").getDay()+6)%7,days=period==="week"?weekDay+1:period==="today"?1:Number(period),from=shiftExerciseDay(day,1-days);
 const results=useMemo(()=>muscleTraining(rows,{from,to:day,mode}),[rows,from,day,mode]);
 // The weekly reference stays fixed during a calendar week; 30-day view scales to duration.
 const goal=period==="30"?target*30/7:target;
 const score=id=>results.groups[id]?.sets||0,band=id=>volumeBand(score(id),goal),headBand=id=>volumeBand(results.heads[id]||0,goal);
 const low=MUSCLE_GROUPS.filter(([id])=>score(id)<goal*.25);
 const recent=useMemo(()=>muscleTraining(rows,{from:shiftExerciseDay(day,-1),to:day,mode}),[rows,day,mode]);
 return <section className="ft-muscle-panel" aria-label="Muscles worked">
 <FunctionalTraining rows={rows} day={day}/><details className="ft-muscle-balance-disclosure"><summary>Personal training balance</summary><TrainingBalance rows={rows} day={day}/></details><div className="ft-muscle-topline"><strong>Muscles worked</strong><button type="button" aria-label="Muscle model information" onClick={()=>setShowInfo(v=>!v)}>ⓘ</button></div>
 <div className="ft-muscle-period">{[["today","Today"],["week","This week"],["7","7 days"],["30","30 days"]].map(([id,label])=><button type="button" key={id} aria-pressed={period===id} onClick={()=>setPeriod(id)}>{label}</button>)}</div>
 <details><summary>Filter sets</summary><div className="ft-muscle-period ft-muscle-effort-modes">{[["all","All sets"],["working","Working sets"],["demanding","Demanding"]].map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}</div></details>
 <div className="ft-muscle-topline"><small>{from} – {day}</small><small>{results.mapped}/{results.total} included sets mapped</small></div>
 {results.personalized>0&&<small>{results.personalized} included sets use recorded personal emphasis adjustments.</small>}<small>{results.recorded} recorded · {results.warmup} warm-up · {results.technique} technique · {results.unclassified} unclassified</small>
 <small>{results.rated} non-practice sets rated · {results.demanding} demanding · {results.lighter} lighter</small>
 {mode==="working"&&results.unclassified>0&&<small>Unclassified sets are included provisionally; no effort rating is assumed.</small>}
 {mode==="demanding"&&<small>Only hard and maximum-effort non-practice sets, including earlier demanding ratings. Unrated sets are omitted, not assumed easy.</small>}
 <DepthMaps band={band} headBand={headBand} selected={selected} onSelect={toggle} inspect={inspect} onInspect={onInspect}/><Legend weekly/>
 <label className="ft-muscle-target">Weekly colour reference <select value={target} onChange={e=>setTarget(Number(e.target.value))}>{[5,8,10,12,15,20].map(n=><option key={n} value={n}>{n} weighted sets</option>)}</select></label>
 {showInfo&&<div className="ft-muscle-explanation"><small>Direct roles count 1, indirect roles 0.5, stabilising roles 0.25 per completed set. The 0.25 is an app-specific approximation; these values do not measure effort, muscle growth, fatigue or strength. All sets shows every completed set; Working excludes marked warm-ups and technique sets but includes unclassified history. Demanding filters to explicitly rated hard/maximum effort (legacy RIR 0–3 or RPE 7–10); these are descriptive categories, not physiological stimulus multipliers. <a href="https://pubmed.ncbi.nlm.nih.gov/38970765/">Proximity-to-failure evidence</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/">ACSM guidance</a>. The weekly colour reference is a display setting, not a prescription. <a href="https://pubmed.ncbi.nlm.nih.gov/41343037/">Fractional-set research</a> · <a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/11-chapter-review">Anatomy reference</a>.</small></div>}
 <GroupRows score={score} headScore={id=>results.heads[id]} band={band} headBand={headBand} selected={selected} onSelect={toggle} inspect={inspect} onInspect={onInspect} weekly/>
 <div className="ft-muscle-topline"><b>Training variety</b><small>{results.exerciseCount} exercises · {results.groupCount}/{MUSCLE_GROUPS.length} groups</small></div>
 <div className="ft-muscle-patterns">{Object.entries(results.patterns).sort((a,b)=>b[1]-a[1]).map(([name,n])=><div key={name}><span>{name}</span><i><i style={{width:100*n/Math.max(1,results.mapped)+"%"}}/></i><b>{n}</b></div>)}</div>
 {results.mapped>0&&low.length>0&&<details><summary>Lower recorded exposure · {low.length} groups</summary><small>{low.map(g=>g[1]).join(", ")}. This does not establish a weakness or imply that all groups need equal volume.</small></details>}
 {results.unknown.length>0&&<details><summary>Unmapped exercises · {results.unknown.length}</summary>{results.unknown.map(x=><div key={x.name}>{x.name} · {x.sets} sets</div>)}</details>}
 {results.timedHolds>0&&<details><summary>Static holds · {results.timedHolds} · {results.holdSeconds}s total</summary><small>Seconds of estimated involvement by muscle group. These are not added to repetition-based weighted set totals.</small>{MUSCLE_GROUPS.filter(([id])=>results.holdGroups[id]).map(([id,label])=><div key={id}><b>{label}</b> · {results.holdGroups[id]}s</div>)}</details>}{!results.total&&!results.timedHolds&&<small>No sets match this view for the selected period.</small>}
 <details><summary>Recent exposure · last 2 calendar days</summary>{MUSCLE_GROUPS.filter(([id])=>recent.groups[id]?.sets>0).sort((a,b)=>recent.groups[b[0]].sets-recent.groups[a[0]].sets).map(([id,label])=><div className="ft-muscle-topline" key={id}><span>{label}</span><b>{round(recent.groups[id].sets)} weighted sets</b></div>)}{!recent.mapped&&<small>No mapped sets in this period.</small>}<small>Recent training is not a measurement of fatigue or recovery.</small></details><small>Estimates use completed gym sets only. Other activities and unrecorded training are not included.</small>
 </section>
}
