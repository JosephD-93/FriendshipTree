import React,{useEffect,useRef,useState} from "react";
import {DesignButton,DesignCard,controlStyle} from "./DesignControls.jsx";
import {ChevronLeft,ChevronRight,Check,X,Plus} from "lucide-react";
import {normalizeHex,hexToHsv,hsvToHex,gridColours,hexagonLayout,cyclePicker,MAX_SAVED_COLOURS} from "./colourPickerModel.js";
import {onColour} from "./appearance.js";
import "./ColourPicker.css";
const MODES={grid:"Colour grid",hexagon:"Hexagon",gradient:"Gradient"};
const GRID=gridColours(),HEX=hexagonLayout();
export default function ColourPicker({palette:p,value,label,onChange,saved=[],onSave,onRemove,onClose}){
 const [mode,setMode]=useState("grid"),[draft,setDraft]=useState(value),[remove,setRemove]=useState(false);
 const [hsv,setHsv]=useState(()=>hexToHsv(value)),last=useRef(normalizeHex(value)),swipe=useRef(null),ignoreTap=useRef(false);
 const current=normalizeHex(value)||"#000000",valid=normalizeHex(draft),S=p.scale;
 useEffect(()=>{if(current!==last.current){last.current=current;setDraft(current);setHsv(hexToHsv(current))}},[current]);
 const choose=(hex,nextHsv)=>{const c=normalizeHex(hex);if(!c)return;last.current=c;setDraft(c);setHsv(nextHsv||hexToHsv(c));onChange(c)};
 const changeHsv=patch=>{const next={...hsv,...patch};choose(hsvToHex(next.h,next.s,next.v),next)};
 const step=n=>setMode(m=>cyclePicker(m,n));
 const touchStart=e=>{if(e.touches.length===1){const t=e.touches[0];swipe.current={x:t.clientX,y:t.clientY};ignoreTap.current=false}};
 const touchEnd=e=>{if(!swipe.current)return;const t=e.changedTouches[0],dx=t.clientX-swipe.current.x,dy=t.clientY-swipe.current.y;swipe.current=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3){ignoreTap.current=true;step(dx<0?1:-1)}};
 const swipeProps={onTouchStart:touchStart,onTouchEnd:touchEnd,onTouchCancel:()=>{swipe.current=null}};
 const swatch=(c,i)=><button key={i} type="button" className="ft-picker-cell" style={{background:c,color:onColour(c)}} aria-label={c} aria-pressed={current===c} title={c} onClick={()=>{if(ignoreTap.current){ignoreTap.current=false;return}choose(c)}}>{current===c&&<Check size={15} strokeWidth={3}/>}</button>;
 const fromPoint=e=>{const r=e.currentTarget.getBoundingClientRect();if(!r.width||!r.height)return;changeHsv({s:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),v:1-Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))})};
 return <DesignCard palette={p} className="ft-colour-picker" style={{marginTop:S.space,padding:S.space}}>
  <header className="ft-picker-header"><strong>{label}</strong><DesignButton compact palette={p} aria-label="Close colour picker" onClick={onClose}><X size={18}/></DesignButton></header>
  <div className="ft-picker-mode" {...swipeProps}><DesignButton compact palette={p} aria-label="Previous colour picker" onClick={()=>step(-1)}><ChevronLeft size={20}/></DesignButton><div aria-live="polite"><strong>{MODES[mode]}</strong><div className="ft-picker-dots" aria-label="Picker style">{Object.keys(MODES).map(m=><button type="button" key={m} aria-label={MODES[m]} aria-pressed={mode===m} onClick={()=>setMode(m)} style={{background:mode===m?p.accent:p.grid}}/>)}</div></div><DesignButton compact palette={p} aria-label="Next colour picker" onClick={()=>step(1)}><ChevronRight size={20}/></DesignButton></div>
  {mode==="grid"?<div className="ft-picker-grid" {...swipeProps}>{GRID.flat().map((c,i)=>swatch(c,i))}</div>:mode==="hexagon"?<svg className="ft-picker-hexagon" viewBox={"0 0 "+HEX.width+" "+HEX.height} role="group" aria-label="Honeycomb colour picker" {...swipeProps}>{HEX.cells.map(cell=>{const c=cell.color,selected=current===c,points=cell.vertices.map(v=>v.join(",")).join(" "),inset=cell.vertices.map(([x,y])=>[cell.x+(x-cell.x)*.82,cell.y+(y-cell.y)*.82].join(",")).join(" ");return <g key={cell.q+":"+cell.r} role="button" tabIndex={0} aria-label={c} aria-pressed={selected} className="ft-picker-hex-cell" onClick={()=>{if(ignoreTap.current){ignoreTap.current=false;return}choose(c)}} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(c)}}}><polygon points={points} fill={c} stroke={c} strokeWidth=".45"/><polygon className="ft-picker-hex-focus" points={inset} fill="none" stroke={onColour(c)} strokeWidth="1.5" opacity={selected?1:0} pointerEvents="none"/>{selected&&<path d={"M"+(cell.x-4)+" "+cell.y+" l3 3 6 -7"} stroke={onColour(c)} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none"/>}<title>{c}</title></g>})}</svg>:<div className="ft-picker-gradient">
   <div className="ft-picker-sv" aria-label="Saturation and brightness colour field" style={{backgroundColor:hsvToHex(hsv.h,1,1)}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);fromPoint(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))fromPoint(e)}}><span style={{left:(hsv.s*100)+"%",top:((1-hsv.v)*100)+"%",background:current}}/></div>
   <label>Hue <span>{Math.round(hsv.h)}°</span><input aria-label="Hue" className="ft-picker-hue" type="range" min="0" max="359" step="1" value={Math.min(359,Math.round(hsv.h))} onChange={e=>changeHsv({h:Number(e.target.value)})}/></label>
   <label>Saturation <span>{Math.round(hsv.s*100)}%</span><input aria-label="Saturation" type="range" min="0" max="100" value={Math.round(hsv.s*100)} onChange={e=>changeHsv({s:Number(e.target.value)/100})} style={{background:"linear-gradient(to right,"+hsvToHex(hsv.h,0,hsv.v)+","+hsvToHex(hsv.h,1,hsv.v)+")"}}/></label>
   <label>Brightness <span>{Math.round(hsv.v*100)}%</span><input aria-label="Brightness" type="range" min="0" max="100" value={Math.round(hsv.v*100)} onChange={e=>changeHsv({v:Number(e.target.value)/100})} style={{background:"linear-gradient(to right,#000,"+hsvToHex(hsv.h,hsv.s,1)+")"}}/></label>
  </div>}
  <div className="ft-picker-hex-input"><span className="ft-colour-swatch" style={{background:current}}/><label>HEX<input value={draft} aria-label="HEX colour" aria-invalid={!valid} maxLength={7} spellCheck={false} autoCapitalize="characters" onChange={e=>{const raw=e.target.value;setDraft(raw);const c=normalizeHex(raw);if(c&&raw.replace(/^#/,"").length===6){last.current=c;setHsv(hexToHsv(c));onChange(c)}}} onBlur={()=>{if(valid)choose(valid)}} onKeyDown={e=>{if(e.key==="Enter"&&valid){e.preventDefault();choose(valid)}}} style={controlStyle(p,{compact:true})}/></label><DesignButton compact palette={p} disabled={!valid} aria-label="Apply HEX colour" onClick={()=>choose(valid)}><Check size={18}/></DesignButton></div>
  {!valid&&<small style={{color:p.muted}}>Enter 3 or 6 hexadecimal digits.</small>}
  <div className="ft-picker-header"><strong>Saved colours ({saved.length})</strong><DesignButton compact palette={p} aria-label="Save current colour" disabled={saved.includes(current)||saved.length>=MAX_SAVED_COLOURS} onClick={()=>onSave(current)}><Plus size={17}/>Save</DesignButton></div>
  <div className="ft-picker-saved">{saved.map(c=><button key={c} type="button" className="ft-picker-cell" style={{background:c,color:onColour(c)}} aria-label={(remove?"Remove ":"Use ")+c} title={c} aria-pressed={!remove&&current===c} onClick={()=>remove?onRemove(c):choose(c)}>{remove?<X size={14}/>:current===c?<Check size={14}/>:null}</button>)}</div>
  {saved.length>0&&<DesignButton compact palette={p} aria-pressed={remove} onClick={()=>setRemove(x=>!x)}>{remove?"Done removing":"Manage saved colours"}</DesignButton>}
 </DesignCard>;
}
