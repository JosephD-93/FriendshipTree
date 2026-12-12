import {DesignCard,DesignButton,controlStyle} from "./DesignControls.jsx";
import {createPortal} from "react-dom";
import DesignIcon from "./DesignIcon.jsx";
import "./AppearanceStudio.css";
import StudioPreview from "./StudioPreview.jsx";
import React,{useState,useEffect,useRef} from "react";
import BalanceWheel from "./BalanceWheel.jsx";
import {EXAMPLE_POSITIONS,DIMENSIONS} from "./balanceGeometry.js";
import {ROLES,PRESETS,normalizeAppearance,resolvePalette,resolveDesignPalette,identityPaint,identityColour,contrastRatio,onColour,normalizeDisplay,DISPLAY_DEFAULTS,designVariables} from "./appearance.js";

function PlannerPreview({p}){
  const events=[["Morning routine","routine",0,1.5],["Work","work",2,2],["Lunch with friends","social",4.5,1.5],["Gym","health",7,2]];
  return <svg viewBox="0 0 180 226" width="100%" role="img" aria-label="Example daily planner using this palette">
    <rect width="180" height="226" rx="9" fill={p.background} stroke={p.grid}/>
    <path d="M9 0H171Q180 0 180 9V40H0V9Q0 0 9 0" fill={p.frame}/>
    <text x="9" y="15" fontSize="11" fontWeight="700" fill={p.text}>November</text>
    {[23,24,25,26,27,28,29].map((d,i)=><g key={d}><circle cx={14+i*25} cy="29" r="8" fill={i===5?p.accent:"none"}/><text x={14+i*25} y="32" textAnchor="middle" fontSize="8" fill={i===5?onColour(p.accent):p.muted}>{d}</text></g>)}
    <rect y="40" width="180" height="17" fill={p.surface}/><text x="8" y="51" fontSize="8" fill={p.text}>Saturday 28 · Day view</text>
    {Array.from({length:10},(_,i)=><g key={i}><text x="3" y={65+i*15} fontSize="6.5" fill={p.muted}>{String(8+i).padStart(2,"0")}:00</text><line x1="25" x2="177" y1={62+i*15} y2={62+i*15} stroke={p.grid} strokeWidth=".7"/></g>)}
    {events.map(([name,key,start,duration])=>{const paint=identityPaint(p,p[key]);return <g key={key}><rect x="27" y={63+start*15} width="149" height={duration*15-2} rx="3" fill={paint.background} stroke={paint.color}/><text x="32" y={73+start*15} fontSize="8" fontWeight="600" fill={paint.text}>{name}</text></g>})}
    <path d="M0 211H180V217Q180 226 171 226H9Q0 226 0 217Z" fill={p.frame}/>
    {["Map","Planner","Overview","More"].map((n,i)=><text key={n} x={23+i*45} y="221" textAnchor="middle" fontSize="7" fill={i===1?p.accent:p.muted}>{n}</text>)}
  </svg>;
}
export default function AppearanceSettings({value,onChange,darkMode,display,onDisplayChange}){
  const a=normalizeAppearance(value);
  const [previewDark,setPreviewDark]=useState(darkMode);
  const [studioOpen,setStudioOpen]=useState(false);
  const [phonePane,setPhonePane]=useState("settings");
  const dialogRef=useRef(null);
  useEffect(()=>{
    if(!studioOpen)return;
    const dialog=dialogRef.current;dialog?.showModal();
    const app=window.Capacitor?.Plugins?.App;let disposed=false,listener=null;
    if(app?.addListener)Promise.resolve(app.addListener("backButton",()=>setStudioOpen(false))).then(l=>{if(disposed)l?.remove?.();else listener=l}).catch(()=>{});
    return ()=>{disposed=true;listener?.remove?.();if(dialog?.open)dialog.close()};
  },[studioOpen]);
  const [name,setName]=useState("");
  const [perfect,setPerfect]=useState(false);
  const [editing,setEditing]=useState(null);
  const mode=previewDark?"dark":"light";
  const d=normalizeDisplay(display);
  const p=resolveDesignPalette(a,previewDark,d);
  const setDisplay=patch=>onDisplayChange?.(normalizeDisplay({...d,...patch}));
  const presentation=a.presentation||{strength:100,placement:"filled"};
  const updatePresentation=patch=>onChange({...a,presentation:{...presentation,...patch}});
  const choices=[["legacy","Current appearance"],...Object.entries(PRESETS).map(([k,v])=>[k,v.name]),...a.custom.map(v=>[v.id,v.name])];
  function select(id){onChange({...a,selected:id});setEditing(null);}
  function create(){if(a.custom.length>=30)return;const id="custom-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);const item={id,name:name.trim()||"My palette",dark:resolvePalette(a,true),light:resolvePalette(a,false)};onChange({...a,selected:id,custom:[...a.custom,item]});setEditing(id);setName("");}
  const current=a.custom.find(x=>x.id===a.selected);
  const changeColour=(key,colour)=>onChange({...a,custom:a.custom.map(x=>x.id===current.id?{...x,[mode]:{...x[mode],[key]:colour}}:x)});
  const S=p.scale;
  const button={...controlStyle(p),cursor:"pointer",fontSize:S.body,minWidth:0,overflowWrap:"anywhere"};
  const warning=[[p.text,p.background],[p.text,p.surface],[p.text,p.frame],[p.muted,p.background],[p.muted,p.surface],[p.muted,p.frame]].some(([fg,bg])=>contrastRatio(fg,bg)<4.5);
  return <>
    <DesignButton palette={p} onClick={()=>setStudioOpen(true)} style={{width:"100%"}}><DesignIcon name="cfg"/>Open Appearance Studio</DesignButton>
    {studioOpen&&createPortal(<dialog ref={dialogRef} className="ft-appearance-studio" aria-labelledby="ft-studio-title" onCancel={e=>{e.preventDefault();setStudioOpen(false)}} onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} style={{...designVariables(p),background:p.background,color:p.text,fontSize:S.body}}>
    <header className="ft-studio-header"><h3 id="ft-studio-title" style={{fontSize:S.heading,margin:0}}>Appearance Studio</h3><DesignButton palette={p} aria-label="Close Appearance Studio" onClick={()=>setStudioOpen(false)} style={{width:S.touch,padding:0}}><DesignIcon name="close"/></DesignButton></header>
    <nav className="ft-studio-phone-tabs" aria-label="Studio views">{[["demo","Demos"],["settings","Settings"]].map(([id,label])=><DesignButton key={id} palette={p} selected={phonePane===id} aria-pressed={phonePane===id} onClick={()=>setPhonePane(id)}>{label}</DesignButton>)}</nav>
    <div className="ft-studio-workspace" data-phone-pane={phonePane}>
    <section className="ft-studio-demos" aria-label="Live demos">
    <StudioPreview palette={p}/>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,150px),1fr))",gap:S.space,marginTop:S.spaceLarge,alignItems:"start"}}>
      <div>{ROLES.map(([key,label])=><div key={key} style={{display:"flex",alignItems:"center",gap:4,minHeight:21,fontSize:S.caption}}><span style={{width:12,height:12,borderRadius:2,background:p[key],border:"1px solid "+p.grid,flexShrink:0}}/>{label}</div>)}</div>
      <PlannerPreview p={p}/>
    </div>
    <details style={{marginTop:12}}><summary style={{cursor:"pointer",minHeight:S.touch,display:"flex",alignItems:"center",fontWeight:600,fontSize:S.body}}>Balance wheel design preview</summary><p style={{fontSize:S.caption,color:p.muted}}>Example data only. The live Overview uses the same wheel with your own scores.</p><BalanceWheel positions={perfect?Object.fromEntries(DIMENSIONS.map(([key])=>[key,3])):EXAMPLE_POSITIONS} score={perfect?100:78} palette={p} colors={Object.fromEntries(DIMENSIONS.map(([id,label,color])=>[id,identityColour(p,color)]))}/><label style={{display:"flex",alignItems:"center",gap:S.space,minHeight:S.touch,fontSize:S.body}}><input type="checkbox" checked={perfect} onChange={e=>setPerfect(e.target.checked)}/>Preview perfect balance</label></details>
    </section>
    <section className="ft-studio-settings" aria-label="Appearance settings">
    <p style={{fontSize:S.caption,color:p.muted,margin:"0 0 10px"}}>Choose a shared palette. Adjust how distinct category colours look without changing their saved colours. Visual coverage is being extended across the app.</p>
    <div style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall,marginBottom:S.space}}>
      {[true,false].map(d=><button key={String(d)} type="button" aria-pressed={previewDark===d} onClick={()=>setPreviewDark(d)} style={{...button,flex:1,borderColor:previewDark===d?p.accent:p.grid}}>{d?"Dark preview":"Light preview"}</button>)}
    </div>
    <div style={{display:"grid",gap:S.space}}>
      {choices.map(([id,label])=>{const q=resolvePalette({...a,selected:id},previewDark);return <button key={id} type="button" aria-pressed={a.selected===id} onClick={()=>select(id)} style={{...button,textAlign:"left",borderColor:a.selected===id?p.accent:p.grid,display:"flex",flexWrap:"wrap",alignItems:"center",gap:S.space}}><span style={{flex:1,minWidth:0}}>{label}{a.selected===id?" ✓":""}</span><span style={{display:"flex",gap:2}}>{["background","frame","accent","routine","work","health"].map(k=><span key={k} style={{width:12,height:17,borderRadius:2,background:q[k],border:"1px solid "+p.grid}}/>)}</span></button>})}
    </div>
    <div style={{marginTop:S.spaceLarge,padding:S.space,border:"1px solid "+p.grid,borderRadius:S.radiusCard,background:p.surface}}>
      <label style={{display:"block",fontWeight:600}}>Category colour individuality <span style={{float:"right"}}>{presentation.strength}%</span><input type="range" min={0} max={100} step={5} value={presentation.strength} onChange={e=>updatePresentation({strength:Number(e.target.value)})} aria-label="Category colour individuality" style={{display:"block",width:"100%",accentColor:p.accent,margin:"10px 0"}}/></label>
      <div style={{display:"flex",justifyContent:"space-between",color:p.muted,fontSize:S.caption}}><span>Uniform</span><span>Individual / vibrant</span></div>
      <p style={{fontSize:S.caption,margin:"12px 0 6px"}}>Colour placement</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall}}>{[["outline","Outline"],["tinted","Tinted"],["filled","Filled"]].map(([key,label])=><button key={key} type="button" aria-pressed={presentation.placement===key} onClick={()=>updatePresentation({placement:key})} style={{...button,flex:1,borderColor:presentation.placement===key?p.accent:p.grid}}>{label}</button>)}</div>
      <div style={{display:"flex",gap:5,marginTop:12}}>{DIMENSIONS.slice(0,6).map(([id,label,color])=>{const paint=identityPaint(p,color);return <span key={id} title={label} aria-label={label} style={{flex:1,height:22,borderRadius:6,background:paint.background,border:"2px solid "+paint.color}}/>})}</div>
      {a.presentation&&<button type="button" style={{...button,marginTop:8}} onClick={()=>{const {presentation:removed,...rest}=a;onChange(rest)}}>Restore original category styling</button>}
      <small style={{display:"block",color:p.muted,marginTop:8}}>Status colours and stored relationship colours are not changed.</small>
    </div>
    <DesignCard palette={p} style={{marginTop:12}}>
      <strong>Display on this device</strong>
      <p style={{fontSize:p.scale.caption,color:p.muted,margin:"6px 0"}}>Independent of your other devices. Applies to supported controls and cards; calendar time scale and map zoom stay separate.</p>
      <div role="group" aria-label="Display density" style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall,margin:"8px 0"}}>{["compact","balanced","spacious"].map(key=><button type="button" key={key} aria-pressed={d.density===key} onClick={()=>setDisplay({density:key})} style={{...button,flex:1,borderColor:d.density===key?p.accent:p.grid}}>{key[0].toUpperCase()+key.slice(1)}</button>)}</div>
      <label style={{display:"block",marginTop:12}}>Text size <span style={{float:"right"}}>{d.text}%</span><input type="range" min={90} max={125} step={5} value={d.text} onChange={e=>setDisplay({text:Number(e.target.value)})} style={{display:"block",width:"100%",accentColor:p.accent}}/></label>
      <label style={{display:"block",marginTop:12}}>Corner rounding <span style={{float:"right"}}>{d.rounding}px</span><input type="range" min={0} max={20} step={2} value={d.rounding} onChange={e=>setDisplay({rounding:Number(e.target.value)})} style={{display:"block",width:"100%",accentColor:p.accent}}/></label>
      <button type="button" style={{...button,marginTop:8}} onClick={()=>onDisplayChange?.({...DISPLAY_DEFAULTS})}>Reset display settings</button>
    </DesignCard>
    <div style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall,marginTop:S.space}}><input aria-label="New palette name" value={name} onChange={e=>setName(e.target.value)} maxLength={48} placeholder="Palette name" style={{...button,flex:"1 1 120px",minWidth:0}}/><button type="button" disabled={a.custom.length>=30} onClick={create} style={button}>Create</button></div>
    {current&&<><button type="button" onClick={()=>setEditing(editing===current.id?null:current.id)} style={{...button,width:"100%",marginTop:6}}>{editing===current.id?"Done editing":"Edit selected palette"}</button>
      {editing===current.id&&<div style={{marginTop:8}}>{ROLES.map(([key,label])=><label key={key} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:S.body,minHeight:S.touch}}>{label}<input type="color" aria-label={label} value={p[key]} onChange={e=>changeColour(key,e.target.value)} style={{width:44,height:44,padding:3,border:0,background:"transparent"}}/></label>)}</div>}</>}
    {warning&&<p role="status" style={{fontSize:S.caption,color:p.text}}>Some text colours may be difficult to read. Try increasing contrast.</p>}
  </section>
    </div>
    </dialog>,document.body)}
  </>;
}
