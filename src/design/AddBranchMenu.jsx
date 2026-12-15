import React,{useState} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,ListTodo,Users,HeartPulse,UserRound,ShoppingBasket,Camera,Apple,BookOpen,ContactRound,Activity,X,ChevronRight} from "lucide-react";
const groups=[
 {id:"calendar",label:"Calendar",icon:CalendarDays,colour:"accent",items:[["event","Event",CalendarDays],["food","Food or drink",Apple],["photo","Photo journal",Camera],["work","Work timetable",BookOpen]]},
 {id:"tasks",label:"Tasks",icon:ListTodo,colour:"routine",items:[["task","Task",ListTodo],["shopping","Shopping",ShoppingBasket]]},
 {id:"social",label:"Social",icon:Users,colour:"social",items:[["person","Add person",UserRound],["group","Add group",Users],["contacts","From contacts",ContactRound]]},
 {id:"health",label:"Health",icon:HeartPulse,colour:"health",items:[["tracker","Health tracker",Activity],["quick-health","Quick health log",HeartPulse]]}
];
export default function AddBranchMenu({palette,onClose,onSelect}){
 const [expanded,setExpanded]=useState("calendar");
 const colour=g=>palette[g.colour]||palette.accent;
 const button=(active=false)=>({border:"1px solid "+palette.grid,background:active?palette.surface:palette.frame,color:palette.text,borderRadius:999,minHeight:44,padding:"8px 12px",display:"flex",alignItems:"center",gap:8,font:"inherit",fontSize:13,fontWeight:700,boxShadow:active?"0 0 0 1px "+palette.accent+",0 0 14px color-mix(in srgb,"+palette.accent+" 24%,transparent)":"0 5px 18px #0002"});
 return createPortal(<><button aria-label="Close add menu" onClick={onClose} style={{position:"fixed",inset:0,zIndex:998,border:0,background:"#0002"}}/><section aria-label="Add options" className="ft-add-branches" style={{position:"fixed",zIndex:999,right:12,bottom:"calc(76px + env(safe-area-inset-bottom))",width:"min(390px,calc(100vw - 24px))",maxHeight:"min(72dvh,620px)",overflowY:"auto",padding:12,borderRadius:20,border:"1px solid "+palette.grid,background:palette.frame,color:palette.text,boxShadow:"0 12px 40px #0005",display:"grid",gap:8}}>
 <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"2px 4px 6px"}}><strong style={{fontSize:14}}>Add something</strong><button onClick={onClose} aria-label="Close" style={{border:0,background:"transparent",color:palette.muted,padding:6}}><X size={18}/></button></header>
 {groups.map((g,i)=>{const Icon=g.icon,c=colour(g),open=expanded===g.id;return <div key={g.id} style={{position:"relative",display:"grid",gridTemplateColumns:"minmax(116px, .9fr) minmax(0,1.3fr)",alignItems:"start",gap:8,padding:"2px 0"}}>
  <button type="button" aria-expanded={open} onClick={()=>setExpanded(open?"":g.id)} style={{...button(open),justifyContent:"flex-start",borderColor:open?c:palette.grid,boxShadow:open?"0 0 12px color-mix(in srgb,"+c+" 30%,transparent)":"none"}}><Icon size={18} color={c}/><span>{g.label}</span><ChevronRight size={15} style={{marginLeft:"auto",transform:open?"rotate(90deg)":"none",transition:"transform .18s"}}/></button>
  <div style={{position:"relative",display:"grid",gap:6,paddingLeft:10,borderLeft:"1px solid "+(open?c:palette.grid),marginLeft:3}}>
   {g.items.map(([id,label,ItemIcon])=><button key={id} type="button" onClick={()=>onSelect(id)} style={{...button(),justifyContent:"flex-start",minHeight:38,fontSize:12,borderColor:open?c:palette.grid,boxShadow:open?"0 0 9px color-mix(in srgb,"+c+" 18%,transparent)":"none",opacity:open?1:.78,transform:open?"translateX(0)":"translateX(-2px)",transition:"transform .18s,opacity .18s"}}><ItemIcon size={16} color={c}/>{label}</button>)}
  </div>
  {i<groups.length-1&&<span aria-hidden="true" style={{position:"absolute",bottom:-5,left:18,width:2,height:10,background:"linear-gradient("+c+","+colour(groups[i+1])+")",opacity:.65}}/>}
 </div>})}
 <div style={{display:"flex",justifyContent:"flex-end",paddingTop:3}}><small style={{color:palette.muted,fontSize:10}}>Choose a branch to continue</small></div>
 </section></>,document.body);
}
