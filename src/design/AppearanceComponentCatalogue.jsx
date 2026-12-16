import React,{useState} from "react";
import {DesignButton,DesignCard} from "./DesignControls.jsx";
import {healthStatusColours} from "./appearance.js";

// Demonstration-only catalogue. Does not write appearance preferences or app data.
const families=[
 ["buttons","Buttons","Actions and quick-add controls","button"],
 ["activities","Calendar activities","Time blocks and appointments","activity"],
 ["cards","Cards and panels","Grouped information and expanded views","card"],
 ["bars","Progress bars","Sleep, health and progress indicators","bar"],
 ["inputs","Input fields","Text entry and form controls","input"],
 ["menus","Menus","Pop-up panels and selections","menu"],
 ["icons","Icon backgrounds","Small circular or squared icon containers","icon"]
];
const styles=[["square","Square"],["rounded","Rounded"],["pill","Pill"]];
const shapeRadius=(shape,height=40)=>shape==="square"?0:shape==="pill"?height/2:Math.min(12,height*.25);
export default function AppearanceComponentCatalogue({palette:p}){
 const [shape,setShape]=useState("rounded");
 const [overrides,setOverrides]=useState({});
 const S=p.scale;
 return <section aria-label="Component appearance catalogue" style={{display:"grid",gap:S.spaceLarge,color:p.text}}>
  <div><strong>Component appearance catalogue</strong><p style={{color:p.muted,fontSize:S.caption,margin:"4px 0"}}>Explore shapes using live React controls. These choices are previews only and do not change your saved theme.</p></div>
  <div role="group" aria-label="Example global shape">
   <strong style={{fontSize:S.caption}}>Example global shape</strong>
   <div style={{display:"flex",gap:S.spaceSmall,flexWrap:"wrap",marginTop:S.spaceSmall}}>{styles.map(([id,label])=><DesignButton key={id} palette={p} selected={shape===id} aria-pressed={shape===id} onClick={()=>setShape(id)}>{label}</DesignButton>)}</div>
  </div>
  {families.map(([id,title,description,type])=>{
   const selected=overrides[id]||"inherit",actual=selected==="inherit"?shape:selected,r=shapeRadius(actual),border="1px solid "+p.grid;
   const common={border,borderRadius:r,background:p.surface,color:p.text,boxSizing:"border-box"};
   return <DesignCard key={id} palette={p} style={{padding:S.space,display:"grid",gap:S.space}}>
    <div><strong>{title}</strong><div style={{fontSize:S.caption,color:p.muted}}>{description}</div></div>
    <label style={{fontSize:S.caption}}>Shape override <select aria-label={title+" shape"} value={selected} onChange={e=>setOverrides(v=>({...v,[id]:e.target.value}))} style={{marginLeft:8,background:p.background,color:p.text,border,borderRadius:S.radiusSmall,padding:6}}>
     <option value="inherit">Use global ({shape})</option>{styles.map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    <div style={{padding:S.space,background:p.background,borderRadius:S.radiusCard,minHeight:56,display:"flex",alignItems:"center",justifyContent:"center"}}>
     {type==="button"?<button type="button" style={{...common,padding:"10px 20px",minHeight:44}}>+ Add event</button>:
      type==="activity"?<div style={{...common,width:"100%",padding:10,borderLeft:"3px solid "+p.accent,textAlign:"center"}}>09:00 · Morning routine</div>:
      type==="card"?<div style={{...common,width:"100%",padding:12}}><strong>Daily summary</strong><div style={{fontSize:S.caption,color:p.muted}}>Example information card</div></div>:
      type==="bar"?<div style={{...common,width:"100%",height:20,overflow:"hidden"}}><div style={{width:"65%",height:"100%",background:p.accent,borderRadius:r}}/></div>:
      type==="input"?<input aria-label="Example text field" readOnly value="Example entry" style={{...common,width:"100%",padding:12,fontSize:S.body}}/>:
      type==="menu"?<div style={{...common,width:"100%",padding:10,display:"grid",gap:8}}><span>Calendar</span><span>Tasks</span><span>Health</span></div>:
      <div style={{...common,width:48,height:48,borderRadius:shapeRadius(actual,48),display:"grid",placeItems:"center",fontSize:24}}>+</div>}
    </div>
   </DesignCard>;
  })}
  <div style={{fontSize:S.caption,color:p.muted}}>Shape examples are independent of real settings. Status colours, touch behaviour, calendar times and stored data remain unchanged.</div>
 </section>;
}

// CI verification: rebuild this component sheet after regression-test merge.
