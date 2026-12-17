import React,{useState,useLayoutEffect} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,ListTodo,Users,HeartPulse,UserRound,ShoppingBasket,Camera,Apple,BookOpen,ContactRound,Activity,X,ChevronRight} from "lucide-react";
const groups=[
 {id:"calendar",label:"Calendar",icon:CalendarDays,colour:"accent",items:[["event","Event",CalendarDays],["food","Food or drink",Apple],["photo","Photo journal",Camera],["work","Work timetable",BookOpen]]},
 {id:"tasks",label:"Tasks",icon:ListTodo,colour:"routine",items:[["task","Task",ListTodo],["shopping","Shopping",ShoppingBasket]]},
 {id:"social",label:"Social",icon:Users,colour:"social",items:[["person","Add person",UserRound],["group","Add group",Users],["contacts","From contacts",ContactRound]]},
 {id:"health",label:"Health",icon:HeartPulse,colour:"health",items:[["tracker","Health tracker",Activity],["quick-health","Quick health log",HeartPulse]]}
];
const ADD_LAYOUT_KEY="ft_vertical_add_menu";
export function readVerticalAdd(){try{return localStorage.getItem(ADD_LAYOUT_KEY)!=="false"}catch{return true}}
export function AddMenuSettings(){const [vertical,setVertical]=useState(readVerticalAdd);return <label style={{display:"flex",alignItems:"center",gap:8,minHeight:48}}><input type="checkbox" checked={vertical} onChange={e=>{const v=e.target.checked;setVertical(v);try{localStorage.setItem(ADD_LAYOUT_KEY,String(v))}catch{}}}/>Vertical quick-add menu</label>}
export const QUICK_ADD_TILE=54;
export const quickAddRowStyle={display:"flex",flexDirection:"row-reverse",alignItems:"center",gap:6,maxWidth:"100%",minWidth:0};
export const quickAddPresetsStyle={display:"flex",flexDirection:"row-reverse",gap:6,overflowX:"auto",minWidth:0,scrollbarWidth:"none"};
export function useQuickAddAnchor(){
 const [anchor,setAnchor]=useState(()=>({right:Math.max(8,window.innerWidth/8-QUICK_ADD_TILE/2),bottom:76,maxWidth:Math.max(QUICK_ADD_TILE,window.innerWidth*7/8+QUICK_ADD_TILE/2-8),maxHeight:Math.max(QUICK_ADD_TILE,window.innerHeight-84)}));
 useLayoutEffect(()=>{
  const nav=document.querySelector(".ft-bottom-tabs"),add=document.querySelector('[data-ft-add-tab="true"]');
  const measure=()=>{
   const w=window.innerWidth,h=window.innerHeight,r=add?.getBoundingClientRect(),n=nav?.getBoundingClientRect();
   const center=r&&r.width>0?r.left+r.width/2:w*7/8;
   const right=Math.max(8,w-center-QUICK_ADD_TILE/2),bottom=Math.max(8,h-(n?.top??r?.top??h-68)+8);
   const next={right,bottom,maxWidth:Math.max(QUICK_ADD_TILE,w-right-8),maxHeight:Math.max(QUICK_ADD_TILE,h-bottom-8)};
   setAnchor(prev=>Object.keys(next).every(k=>next[k]===prev[k])?prev:next);
  };
  measure();
  const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
  if(nav)ro?.observe(nav);if(add)ro?.observe(add);ro?.observe(document.documentElement);
  window.addEventListener("resize",measure);window.visualViewport?.addEventListener("resize",measure);
  return()=>{ro?.disconnect();window.removeEventListener("resize",measure);window.visualViewport?.removeEventListener("resize",measure)};
 },[]);
 return {position:"fixed",zIndex:999,...anchor,width:"max-content",boxSizing:"border-box",overflowY:"auto",overflowX:"hidden",scrollbarWidth:"none",display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6,padding:0};
}
function AddGlyph({Icon}){return <svg viewBox="0 0 28 28" width="32" height="32" aria-hidden="true"><Icon x={1} y={4} width={21} height={21} strokeWidth={1.8}/><path d="M23 2v6M20 5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
export default function AddBranchMenu({palette,onClose,onSelect}){
 const [expanded,setExpanded]=useState("");
 const vertical=readVerticalAdd(),anchorStyle=useQuickAddAnchor();
 const colour=g=>palette[g.colour]||palette.accent;
 const button=(active=false)=>({border:"1px solid "+palette.grid,background:active?palette.surface:palette.frame,color:palette.text,borderRadius:999,minHeight:Math.max(48,palette.scale?.touch||48),minWidth:48,padding:"8px 12px",display:"flex",alignItems:"center",gap:8,font:"inherit",fontSize:13,fontWeight:700,boxShadow:active?"0 0 0 1px "+palette.accent+",0 0 14px color-mix(in srgb,"+palette.accent+" 24%,transparent)":"0 5px 18px #0002"});
 if(vertical)return createPortal(<><button aria-label="Close add menu" onClick={onClose} style={{position:"fixed",inset:0,zIndex:998,border:0,background:"#0002"}}/><section aria-label="Quick add" style={anchorStyle}>
 {groups.map(g=>{const Icon=g.icon,c=colour(g),open=expanded===g.id;const tile={...button(),width:QUICK_ADD_TILE,height:QUICK_ADD_TILE,minWidth:QUICK_ADD_TILE,flexShrink:0,padding:0,borderRadius:palette.scale?.radiusButton??10,justifyContent:"center",color:c};return <div key={g.id} style={quickAddRowStyle}><button type="button" title={g.label} aria-label={g.label} aria-expanded={open} onClick={()=>setExpanded(open?"":g.id)} style={{...tile,borderColor:open?c:palette.grid}}><AddGlyph Icon={Icon}/></button>{open&&<div style={quickAddPresetsStyle}>{g.items.map(([id,label,ItemIcon])=><button key={id} type="button" title={label} aria-label={label} onClick={()=>onSelect(id)} style={tile}><AddGlyph Icon={ItemIcon}/></button>)}</div>}</div>})}
 </section></>,document.body);
 return createPortal(<><button aria-label="Close add menu" onClick={onClose} style={{position:"fixed",inset:0,zIndex:998,border:0,background:"#0002"}}/><section aria-label="Add options" className="ft-add-branches" style={{position:"fixed",zIndex:999,right:12,bottom:"calc(76px + env(safe-area-inset-bottom))",width:"min(390px,calc(100vw - 24px))",maxHeight:"min(72dvh,620px)",overflowY:"auto",padding:12,borderRadius:20,border:"1px solid "+palette.grid,background:palette.frame,color:palette.text,boxShadow:"0 12px 40px #0005",display:"grid",gap:8}}>
 <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"2px 4px 6px"}}><strong style={{fontSize:14}}>Add something</strong><button onClick={onClose} aria-label="Close" style={{border:0,background:"transparent",color:palette.muted,padding:6,minWidth:48,minHeight:48}}><X size={18}/></button></header>
 {groups.map((g,i)=>{const Icon=g.icon,c=colour(g),open=expanded===g.id;return <div key={g.id} style={{position:"relative",display:"grid",gridTemplateColumns:"minmax(116px, .9fr) minmax(0,1.3fr)",alignItems:"start",gap:8,padding:"2px 0"}}>
  <button type="button" aria-expanded={open} onClick={()=>setExpanded(open?"":g.id)} style={{...button(open),justifyContent:"flex-start",borderColor:open?c:palette.grid,boxShadow:open?"0 0 12px color-mix(in srgb,"+c+" 30%,transparent)":"none"}}><Icon size={18} color={c}/><span>{g.label}</span><ChevronRight size={15} style={{marginLeft:"auto",transform:open?"rotate(90deg)":"none",transition:"transform .18s"}}/></button>
  <div style={{position:"relative",display:"grid",gap:6,paddingLeft:10,borderLeft:"1px solid "+(open?c:palette.grid),marginLeft:3,minHeight:44}}>
   {open&&g.items.map(([id,label,ItemIcon],j)=><button key={id} type="button" onClick={()=>onSelect(id)} style={{...button(),justifyContent:"flex-start",minHeight:Math.max(48,palette.scale?.touch||48),fontSize:12,borderColor:c,boxShadow:"0 0 9px color-mix(in srgb,"+c+" 18%,transparent)",animation:"ftAddBranchIn .18s ease both",animationDelay:(j*35)+"ms"}}><ItemIcon size={16} color={c}/>{label}</button>)}
  </div>
  {i<groups.length-1&&<span aria-hidden="true" style={{position:"absolute",bottom:-5,left:18,width:2,height:10,background:"linear-gradient("+c+","+colour(groups[i+1])+")",opacity:.65}}/>}
 </div>})}
 <div style={{display:"flex",justifyContent:"flex-end",paddingTop:3}}><small style={{color:palette.muted,fontSize:10}}>Choose a branch to continue</small></div>
 </section></>,document.body);
}
