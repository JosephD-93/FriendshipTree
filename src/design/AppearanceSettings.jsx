import {AddMenuSettings} from "./AddBranchMenu.jsx";
import HapticSettings from "./HapticSettings.jsx";
import AppIconSettings from "./AppIconSettings.jsx";
import WidgetStudio from "./WidgetStudio.jsx";
import HabitIcon from "./HabitIcon.jsx";
import ColourPicker from "./ColourPicker.jsx";
import {MAX_CUSTOM_PALETTES,MAX_SAVED_COLOURS,normalizeSavedColours,COLOUR_FAMILIES} from "./colourPickerModel.js";
import {DesignCard,DesignButton,controlStyle} from "./DesignControls.jsx";
import {createPortal} from "react-dom";
import DesignIcon from "./DesignIcon.jsx";
import "./AppearanceStudio.css";
import StudioPreview from "./StudioPreview.jsx";
import InspirationStudio from "./InspirationStudio.jsx";
import AppearancePresetTransfer from "./AppearancePresetTransfer.jsx";
import {appearanceWithPreset} from "./appearancePreset.js";
import AppearanceComponentCatalogue from "./AppearanceComponentCatalogue.jsx";
import React,{useState,useEffect,useRef} from "react";
import {DIMENSIONS} from "./balanceGeometry.js";
import {ROLES,PRESETS,normalizeAppearance,resolvePalette,resolveDesignPalette,identityPaint,identityColour,contrastRatio,onColour,normalizeDisplay,DISPLAY_DEFAULTS,designVariables,categoryBaseColour,categoryPaint,categoryColour,habitCardPaint} from "./appearance.js";

export default function AppearanceSettings({value,onChange,darkMode,display,onDisplayChange,dimensions}){
  const a=normalizeAppearance(value);
  const [previewDark,setPreviewDark]=useState(darkMode);
  const [studioOpen,setStudioOpen]=useState(false);
  const [phonePane,setPhonePane]=useState("settings");
  const [demoPane,setDemoPane]=useState("screens");
  const [inspirationPreview,setInspirationPreview]=useState(null),[importPreview,setImportPreview]=useState(null);
  const dialogRef=useRef(null);
  useEffect(()=>{
    if(!studioOpen)return;
    const dialog=dialogRef.current;dialog?.showModal();
    const app=window.Capacitor?.Plugins?.App;let disposed=false,listener=null;
    if(app?.addListener)Promise.resolve(app.addListener("backButton",()=>setStudioOpen(false))).then(l=>{if(disposed)l?.remove?.();else listener=l}).catch(()=>{});
    return ()=>{disposed=true;listener?.remove?.();if(dialog?.open)dialog.close()};
  },[studioOpen]);
  const [name,setName]=useState("");
  const [editing,setEditing]=useState(null);
  const [picker,setPicker]=useState(null);
  const mode=previewDark?"dark":"light";
  const d=normalizeDisplay(display);
  const p=resolveDesignPalette(a,previewDark,d);
  const [widgetTheme,setWidgetTheme]=useState(()=>localStorage.getItem("ft_widget_theme_mode")==="wallpaper"?"wallpaper":"app");
  const draft=importPreview||inspirationPreview;
  const demoPalette=draft?{...resolveDesignPalette({...a,...(Object.hasOwn(draft,"presentation")?{presentation:draft.presentation}:{}),...(Object.hasOwn(draft,"categoryColours")?{categoryColours:draft.categoryColours}:{}),...(Object.hasOwn(draft,"categoryFamily")?{categoryFamily:draft.categoryFamily}:{}),...(Object.hasOwn(draft,"habitIconMode")?{habitIconMode:draft.habitIconMode}:{})},previewDark,draft.deviceDisplay||d),...draft[mode]}:p;
  function applyPreset(preset,applyDisplay=false){const id="custom-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);onChange(appearanceWithPreset(a,preset,id));if(applyDisplay&&preset.deviceDisplay)onDisplayChange?.(normalizeDisplay(preset.deviceDisplay));setEditing(null);setPicker(null);setInspirationPreview(null);setImportPreview(null);}
  const setDisplay=patch=>onDisplayChange?.(normalizeDisplay({...d,...patch}));
  const presentation=a.presentation||{strength:100,placement:"filled"};
  const updatePresentation=patch=>onChange({...a,presentation:{...presentation,...patch}});
  const choices=[["legacy","Current appearance"],...Object.entries(PRESETS).map(([k,v])=>[k,v.name]),...a.custom.map(v=>[v.id,v.name])];
  function select(id){onChange({...a,selected:id});setEditing(null);setPicker(null);}
  function create(){if(a.custom.length>=MAX_CUSTOM_PALETTES)return;const id="custom-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);const item={id,name:name.trim()||"My palette",dark:resolvePalette(a,true),light:resolvePalette(a,false)};onChange({...a,selected:id,custom:[...a.custom,item]});setEditing(id);setName("");}
  const current=a.custom.find(x=>x.id===a.selected);
  const changeColour=(key,colour)=>onChange({...a,custom:a.custom.map(x=>x.id===current.id?{...x,[mode]:{...x[mode],[key]:colour}}:x)});
  const S=p.scale;
  const pickValue=picker?.kind==="category"?categoryBaseColour(p,picker.id,dimensions?.[picker.id]?.color):p[picker?.id];
  const setPicked=colour=>{if(picker?.kind==="category")onChange({...a,categoryColours:{...a.categoryColours,[picker.id]:colour}});else if(picker&&current)changeColour(picker.id,colour)};
  const resetCategory=id=>{const next={...a.categoryColours};delete next[id];onChange({...a,categoryColours:next})};
  const pickerUI=kind=>picker?.kind===kind&&<ColourPicker key={picker.kind+picker.id} palette={p} value={pickValue} label={picker.label} onChange={setPicked} saved={a.savedColours||[]} onSave={colour=>onChange({...a,savedColours:normalizeSavedColours([...(a.savedColours||[]),colour])})} onRemove={colour=>onChange({...a,savedColours:(a.savedColours||[]).filter(c=>c!==colour)})} onClose={()=>setPicker(null)}/>;
  useEffect(()=>{
    if(!studioOpen)return;
    const root=document.documentElement,meta=document.querySelector('meta[name="theme-color"]'),previous=root.style.backgroundColor,previousMeta=meta?.getAttribute("content");
    root.style.backgroundColor=p.frame;meta?.setAttribute("content",p.frame);
    return ()=>{root.style.backgroundColor=previous;if(previousMeta!==null&&previousMeta!==undefined)meta?.setAttribute("content",previousMeta)};
  },[studioOpen,p.frame]);
  const button={...controlStyle(p),cursor:"pointer",fontSize:S.body,minWidth:0,overflowWrap:"anywhere"};
  const warning=[[p.text,p.background],[p.text,p.surface],[p.text,p.frame],[p.muted,p.background],[p.muted,p.surface],[p.muted,p.frame]].some(([fg,bg])=>contrastRatio(fg,bg)<4.5);
  return <>
    <AppIconSettings palette={p}/>
    <HapticSettings/>
    <AddMenuSettings/>
    <WidgetStudio palette={p}/>
    <DesignButton palette={p} onClick={()=>setStudioOpen(true)} style={{width:"100%"}}><DesignIcon name="cfg"/>Open Appearance Studio</DesignButton>
    {studioOpen&&createPortal(<dialog ref={dialogRef} className="ft-appearance-studio" aria-labelledby="ft-studio-title" onCancel={e=>{e.preventDefault();setStudioOpen(false)}} onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} style={{...designVariables(p),background:p.background,color:p.text,fontSize:S.body}}>
    <header className="ft-studio-header"><h3 id="ft-studio-title" style={{fontSize:S.body,margin:0}}>Appearance Studio</h3><DesignButton palette={p} aria-label="Close Appearance Studio" onClick={()=>setStudioOpen(false)} className="ft-studio-close" style={{width:S.touch,padding:0}}><DesignIcon name="close"/></DesignButton></header>
    <nav className="ft-studio-phone-tabs" aria-label="Studio views">{[["demo","Demos"],["settings","Settings"]].map(([id,label])=><DesignButton key={id} palette={p} selected={phonePane===id} aria-pressed={phonePane===id} onClick={()=>setPhonePane(id)}>{label}</DesignButton>)}</nav>
    <div className="ft-studio-workspace" data-phone-pane={phonePane}>
    <section className="ft-studio-demos" aria-label="Live demos">
    <nav aria-label="Preview type" style={{display:"flex",gap:S.spaceSmall,marginBottom:S.space}}><DesignButton palette={p} selected={demoPane==="screens"} aria-pressed={demoPane==="screens"} onClick={()=>setDemoPane("screens")}>Screen demos</DesignButton><DesignButton palette={p} selected={demoPane==="components"} aria-pressed={demoPane==="components"} onClick={()=>setDemoPane("components")}>Component sheet</DesignButton></nav>
    {draft&&<div className="ft-studio-draft-label" style={{color:demoPalette.text,background:demoPalette.surface}}>Unsaved {importPreview?"import":"inspiration"} preview</div>}
    <div style={{...designVariables(demoPalette),background:demoPalette.background,color:demoPalette.text,borderRadius:demoPalette.scale.radiusCard}}>{demoPane==="components"?<AppearanceComponentCatalogue palette={demoPalette}/>:<StudioPreview palette={demoPalette}/>}</div>
    </section>
    <section className="ft-studio-settings" aria-label="Appearance settings"><label style={{display:"grid",gap:6}}>Home-screen widget theme<select value={widgetTheme} onChange={e=>{const mode=e.target.value;setWidgetTheme(mode);localStorage.setItem("ft_widget_theme_mode",mode);window.dispatchEvent(new Event("ft-widget-theme-changed"));}} style={button}><option value="app">Match FriendshipTree</option><option value="wallpaper">Match phone wallpaper colours</option></select></label><button type="button" style={button} onClick={()=>window.dispatchEvent(new Event("ft-widget-theme-changed"))}>Refresh home-screen widgets</button>
    <p style={{fontSize:S.caption,color:p.muted,margin:"0 0 10px"}}>Choose a shared palette. Adjust how distinct category colours look without changing their saved colours. Visual coverage is being extended across the app.</p>
    <div style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall,marginBottom:S.space}}>
      {[true,false].map(d=><button key={String(d)} type="button" aria-pressed={previewDark===d} onClick={()=>setPreviewDark(d)} style={{...button,flex:1,borderColor:previewDark===d?p.accent:p.grid}}>{d?"Dark preview":"Light preview"}</button>)}
    </div>
    <InspirationStudio palette={p} previewDark={previewDark} display={d} atCapacity={a.custom.length>=MAX_CUSTOM_PALETTES} onPreview={setInspirationPreview} onApply={applyPreset}/>
    <AppearancePresetTransfer palette={p} appearance={a} display={d} name={choices.find(([id])=>id===a.selected)?.[1]} atCapacity={a.custom.length>=MAX_CUSTOM_PALETTES} onPreview={setImportPreview} onApply={applyPreset}/>
    <div style={{display:"grid",gap:S.space}}>
      {choices.map(([id,label])=>{const q=resolvePalette({...a,selected:id},previewDark);return <button key={id} type="button" aria-pressed={a.selected===id} onClick={()=>select(id)} style={{...button,textAlign:"left",borderColor:a.selected===id?p.accent:p.grid,display:"flex",flexWrap:"wrap",alignItems:"center",gap:S.space}}><span style={{flex:1,minWidth:0}}>{label}{a.selected===id?" ✓":""}</span><span style={{display:"flex",gap:2}}>{["background","frame","accent","routine","work","health"].map(k=><span key={k} style={{width:12,height:17,borderRadius:2,background:q[k],border:"1px solid "+p.grid}}/>)}</span></button>})}
    </div>
    <div style={{marginTop:S.spaceLarge,padding:S.space,border:"1px solid "+p.grid,borderRadius:S.radiusCard,background:p.surface}}>
      <label style={{display:"block",fontWeight:600}}>Category colour individuality <span style={{float:"right"}}>{presentation.strength}%</span><input type="range" min={0} max={100} step={5} value={presentation.strength} onChange={e=>updatePresentation({strength:Number(e.target.value)})} aria-label="Category colour individuality" style={{display:"block",width:"100%",accentColor:p.accent,margin:"10px 0"}}/></label>
      <div style={{display:"flex",justifyContent:"space-between",color:p.muted,fontSize:S.caption}}><span>Uniform</span><span>Individual / vibrant</span></div>
      <p style={{fontSize:S.caption,margin:"12px 0 6px"}}>Colour placement</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall}}>{[["outline","Outline"],["tinted","Tinted"],["filled","Filled"]].map(([key,label])=><button key={key} type="button" aria-pressed={presentation.placement===key} onClick={()=>updatePresentation({placement:key})} style={{...button,flex:1,borderColor:presentation.placement===key?p.accent:p.grid}}>{label}</button>)}</div>
      <div style={{display:"flex",gap:5,marginTop:12}}>{DIMENSIONS.slice(0,6).map(([id,label,color])=>{const paint=categoryPaint(p,id,dimensions?.[id]?.color||color);return <span key={id} title={label} aria-label={label} style={{flex:1,height:22,borderRadius:6,background:paint.background,border:"2px solid "+paint.color}}/>})}</div>
      {a.presentation&&<button type="button" style={{...button,marginTop:8}} onClick={()=>{const {presentation:removed,...rest}=a;onChange(rest)}}>Restore original category styling</button>}
      <small style={{display:"block",color:p.muted,marginTop:8}}>Status colours and stored relationship colours are not changed.</small>
    </div>
    <DesignCard palette={p} style={{marginTop:12}}>
      <strong>Life category colours</strong>
      <p style={{fontSize:S.caption,color:p.muted,margin:"6px 0"}}>Choose a colour for each category. Individuality still controls how strongly it appears. These choices apply across palettes and light/dark modes.</p>
      <label className="ft-colour-family-control">Category colour family<select aria-label="Category colour family" value={a.categoryFamily||"full"} onChange={e=>onChange({...a,categoryFamily:e.target.value})} style={button}>{Object.entries(COLOUR_FAMILIES).map(([id,f])=><option key={id} value={id}>{id==="full"?"Original colours":f.label}</option>)}</select></label>
      <div className="ft-family-category-preview" aria-label="Live category colours">{DIMENSIONS.map(([id,label,c])=><span key={id} title={label} aria-label={label} style={{background:categoryColour(p,id,dimensions?.[id]?.color||c)}}/>)}</div>
      <p style={{fontSize:S.caption,color:p.muted,margin:"6px 0"}}>Family changes the displayed colours, not your saved HEX values. Select Original colours to remove the effect. The picker edits the original colour.</p>
      <div className="ft-colour-category-grid">{DIMENSIONS.map(([id,label,c])=>{const base=categoryBaseColour(p,id,dimensions?.[id]?.color||c);return <div key={id} className="ft-colour-category"><button type="button" aria-label={"Choose "+label+" colour"} aria-expanded={picker?.kind==="category"&&picker.id===id} onClick={()=>setPicker({kind:"category",id,label})} style={{...button,display:"flex",alignItems:"center",gap:S.space}}><span className="ft-colour-swatch" style={{background:base}}/><span>{label}</span></button>{a.categoryColours?.[id]&&<button type="button" className="ft-colour-reset" aria-label={"Reset "+label+" colour"} title="Reset colour" onClick={()=>resetCategory(id)}>↺</button>}</div>})}</div>
      {pickerUI("category")}
    </DesignCard>
    <DesignCard palette={p} style={{marginTop:12}}>
      <strong>Habit icon colours</strong>
      <p style={{fontSize:S.caption,color:p.muted,margin:"6px 0"}}>Keep the original food and habit icons, remap their distinct colours to the active palette, or use high-contrast monochrome. The card follows its category colour independently.</p>
      <div role="group" aria-label="Habit icon colours" style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall}}>{[["original","Original"],["theme","Theme"],["monochrome","Monochrome"]].map(([id,label])=><button key={id} type="button" aria-pressed={p.habitIconMode===id} onClick={()=>onChange({...a,habitIconMode:id})} style={{...button,flex:1,borderColor:p.habitIconMode===id?p.accent:p.grid}}>{label}</button>)}</div>
      {(()=>{const color=categoryColour(p,"health",dimensions?.health?.color),paint=habitCardPaint(p,color);return <div aria-label="Live habit icon preview" style={{display:"flex",gap:8,justifyContent:"center",padding:8,marginTop:8,borderRadius:S.radiusCard,background:paint.background,border:"1px solid "+paint.color}}>{["🍎","🥦","🫐","🥕"].map((icon,i)=><span key={icon} style={{display:"grid",placeItems:"center",width:38,height:38,borderRadius:"50%",background:paint.progressBackground(i===0?1:0),border:"1px solid "+paint.color}}><span style={{fontSize:24}}><HabitIcon glyph={icon} palette={p}/></span></span>)}</div>})()}
    </DesignCard>
    <DesignCard palette={p} style={{marginTop:12}}>
      <strong>Display on this device</strong>
      <p style={{fontSize:p.scale.caption,color:p.muted,margin:"6px 0"}}>Independent of your other devices. Text size and display density set a consistent Daily timeline spacing across dates; map zoom stays separate.</p>
      <div role="group" aria-label="Display density" style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall,margin:"8px 0"}}>{["compact","balanced","spacious"].map(key=><button type="button" key={key} aria-pressed={d.density===key} onClick={()=>setDisplay({density:key})} style={{...button,flex:1,borderColor:d.density===key?p.accent:p.grid}}>{key[0].toUpperCase()+key.slice(1)}</button>)}</div>
      <label style={{display:"block",marginTop:12}}>Text size <span style={{float:"right"}}>{d.text}%</span><input type="range" min={90} max={125} step={5} value={d.text} onChange={e=>setDisplay({text:Number(e.target.value)})} style={{display:"block",width:"100%",accentColor:p.accent}}/></label>
      <div role="group" aria-label="Shape presets" style={{display:"flex",gap:S.spaceSmall,marginTop:12}}>{[["Flat",0],["Rounded",10],["Pill",20]].map(([label,r])=><button type="button" key={label} aria-pressed={label==="Pill"?d.shape==="pill":!d.shape&&d.rounding===r} style={{...button,flex:1,borderRadius:label==="Pill"?999:r}} onClick={()=>setDisplay({rounding:r,shape:label==="Pill"?"pill":null})}>{label}</button>)}</div>
      <label style={{display:"block",marginTop:12}}>Corner rounding <span style={{float:"right"}}>{d.shape==="pill"?"Pill":d.rounding+"px"}</span><input type="range" min={0} max={20} step={2} value={d.rounding} onChange={e=>setDisplay({rounding:Number(e.target.value),shape:null})} style={{display:"block",width:"100%",accentColor:p.accent}}/></label>
      <button type="button" style={{...button,marginTop:8}} onClick={()=>onDisplayChange?.({...DISPLAY_DEFAULTS})}>Reset display settings</button>
    </DesignCard>
    <div style={{display:"flex",flexWrap:"wrap",gap:S.spaceSmall,marginTop:S.space}}><input aria-label="New palette name" value={name} onChange={e=>setName(e.target.value)} maxLength={48} placeholder="Palette name" style={{...button,flex:"1 1 120px",minWidth:0}}/><button type="button" disabled={a.custom.length>=MAX_CUSTOM_PALETTES} onClick={create} style={button}>Create</button></div>
    {current&&<><button type="button" onClick={()=>setEditing(editing===current.id?null:current.id)} style={{...button,width:"100%",marginTop:6}}>{editing===current.id?"Done editing":"Edit selected palette"}</button>
      {editing===current.id&&<div style={{marginTop:8}}>{ROLES.map(([key,label])=><label key={key} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:S.body,minHeight:S.touch}}>{label}<button type="button" aria-label={"Choose "+label+" colour"} style={{...button,display:"flex",alignItems:"center",gap:S.space}} onClick={()=>setPicker({kind:"role",id:key,label})}><span className="ft-colour-swatch" style={{background:p[key]}}/>{p[key].toUpperCase()}</button></label>)}{pickerUI("role")}</div>}</>}
    {warning&&<p role="status" style={{fontSize:S.caption,color:p.text}}>Some text colours may be difficult to read. Try increasing contrast.</p>}
  </section>
    </div>
    </dialog>,document.body)}
  </>;
}
