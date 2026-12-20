import React,{useState,useRef,useEffect,useMemo} from "react";
import {DesignCard,DesignButton} from "./DesignControls.jsx";
import {INSPIRATION_STYLES,extractInspirationColours,generateInspirationTheme,inspirationPreset} from "./inspirationTheme.js";
import StudioPreview from "./StudioPreview.jsx";
import {designVariables} from "./appearance.js";

async function samplePhoto(file){
 if(file.size>25*1024*1024)throw Error("Choose photos under 25 MB each");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Unreadable photo");
  const scale=Math.min(1,128/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Image processing is unavailable");
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return ctx.getImageData(0,0,canvas.width,canvas.height).data;
 }finally{URL.revokeObjectURL(url)}
}
export default function InspirationStudio({palette:p,previewDark,display,onApply,onPreview,atCapacity}){
 const [open,setOpen]=useState(false),[colours,setColours]=useState([]),[locked,setLocked]=useState([]),[style,setStyle]=useState("balanced"),[faith,setFaith]=useState(70),[name,setName]=useState("My inspiration"),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[showJSON,setShowJSON]=useState(false);
 const generation=useRef(0);useEffect(()=>()=>{generation.current++},[]);
 const S=p.scale;
 const theme=useMemo(()=>colours.length?generateInspirationTheme(colours,{style,faithfulness:faith,locked}):null,[colours,style,faith,locked]);
 useEffect(()=>{onPreview?.(open?theme:null);return()=>onPreview?.(null)},[open,theme,onPreview]);
 const preview=theme?{...p,...theme[previewDark?"dark":"light"],presentation:theme.presentation}:p;
 const json=theme?JSON.stringify(inspirationPreset({name,colours,style,faithfulness:faith,locked,theme,display}),null,2):"";
 async function load(files){
  if(!files.length)return;const g=++generation.current;setBusy(true);setStatus("");setShowJSON(false);
  try{const samples=[];let failed=0;for(const file of files.slice(0,8)){try{samples.push(await samplePhoto(file))}catch{failed++}if(g!==generation.current)return}
   const extracted=extractInspirationColours(samples);if(!extracted.length)throw Error("No readable colours. Try JPEG, PNG or WebP photos.");
   setColours(extracted);setLocked([]);setStatus("Colours extracted locally."+(failed?" "+failed+" photo(s) could not be read.":"")+(files.length>8?" Only the first eight were used.":""));
  }catch(e){if(g===generation.current)setStatus(e.message)}finally{if(g===generation.current)setBusy(false)}
 }
 async function exportFile(){
  const file=new File([json],"FriendshipTree-Appearance.json",{type:"application/json"});
  try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}}catch(e){if(e.name==="AbortError")return;}
  // Android WebViews may not support Blob downloads. The visible JSON is a fallback.
  const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);setShowJSON(true);setStatus("Export requested. If no file appears, copy the JSON below.");
 }
 const control={width:"100%",boxSizing:"border-box",minWidth:0,color:p.text,background:p.surface,border:"1px solid "+p.grid,borderRadius:S.radiusButton,minHeight:S.touch,padding:S.space};
 return <DesignCard palette={p} style={{marginTop:S.spaceLarge,display:"grid",gap:S.space}}>
  <DesignButton palette={p} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Create from inspiration {open?"−":"+"}</DesignButton>
  {open&&<>
   <small style={{color:p.muted}}>Choose up to eight photos. Colour extraction is local; photos are not saved or uploaded.</small>
   <label>Inspiration photos<input style={control} type="file" accept="image/jpeg,image/png,image/webp,image/*" multiple disabled={busy} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";void load(files)}}/></label>
   <DesignButton palette={p} disabled={busy||colours.length>=6} onClick={()=>setColours(c=>[...c,"#669988"])}>Add colour manually</DesignButton>
   {busy&&<span role="status">Extracting colours…</span>}
   {colours.length>0&&<>
    <div style={{display:"flex",flexWrap:"wrap",gap:S.space}}>{colours.map((c,i)=><div key={i} style={{display:"grid",gap:4}}><input aria-label={"Source colour "+(i+1)} type="color" value={c} style={{width:56,height:44}} onChange={e=>{const v=e.target.value;setColours(prev=>prev.map((x,j)=>i===j?v:x));setLocked(prev=>prev.filter(x=>x!==c))}}/><label><input type="checkbox" disabled={!locked.includes(c)&&locked.length>=5} checked={locked.includes(c)} onChange={e=>setLocked(prev=>e.target.checked?[...prev,c]:prev.filter(x=>x!==c))}/>Lock</label><button type="button" style={{...control,minHeight:44,padding:4}} aria-label={"Remove source colour "+(i+1)} onClick={()=>{setColours(prev=>prev.filter((_,j)=>i!==j));setLocked(prev=>prev.filter(x=>x!==c))}}>Remove</button></div>)}</div>
    <small style={{color:p.muted}}>Up to five colours can be locked for accent roles. Readable accent/text variants can still differ. Open Demos to compare the full interface before saving.</small>
    <label>Style<select style={control} value={style} onChange={e=>setStyle(e.target.value)}>{Object.entries(INSPIRATION_STYLES).map(([id,v])=><option key={id} value={id}>{v.label}</option>)}</select></label>
    <label>Faithfulness to original colours: {faith}%<input aria-label="Faithfulness" type="range" min="0" max="100" step="5" style={{width:"100%"}} value={faith} onChange={e=>setFaith(Number(e.target.value))}/></label>
    <div style={{display:"flex",height:32}}>{["accent","routine","work","social","health"].map(key=><span key={key} title={key} style={{flex:1,background:preview[key]}}/>)}</div>
    <div style={{...designVariables(preview),background:preview.background,color:preview.text,padding:S.space,borderRadius:S.radiusCard}}><StudioPreview palette={preview}/></div>
    <label>Preset name<input style={control} value={name} maxLength={48} onChange={e=>setName(e.target.value)}/></label>
    <DesignButton palette={p} disabled={atCapacity||busy} onClick={()=>{try{onApply({name:name.trim()||"Inspiration",...theme});setOpen(false);setStatus("Saved as a custom palette.")}catch(e){setStatus(e.message)}}}>Save and apply palette</DesignButton>
    {atCapacity&&<small>Custom palette limit reached. You can still export the design.</small>}
    <DesignButton palette={p} onClick={exportFile}>Export inspiration preset</DesignButton>
    <DesignButton palette={p} onClick={()=>setShowJSON(v=>!v)}>{showJSON?"Hide preset JSON":"View / copy preset JSON"}</DesignButton>
    {showJSON&&<><textarea aria-label="Preset JSON" readOnly value={json} rows={8} style={control}/><DesignButton palette={p} onClick={async()=>{try{await navigator.clipboard.writeText(json);setStatus("Preset copied.")}catch{setStatus("Select and copy the JSON manually.")}}}>Copy JSON</DesignButton></>}
    <DesignButton palette={p} onClick={()=>{generation.current++;setBusy(false);setColours([]);setLocked([]);setStatus("");setShowJSON(false)}}>Clear inspiration</DesignButton>
   </>}
   {status&&<small role="status">{status}</small>}
  </>}
 </DesignCard>;
}
