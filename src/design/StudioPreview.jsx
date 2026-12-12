import React,{useState} from "react";
import {DESIGN_SCALE,identityPaint,identityColour,contrastRatio} from "./appearance.js";
import {DesignButton,DesignCard} from "./DesignControls.jsx";
import DesignIcon from "./DesignIcon.jsx";
import {TASK_CATEGORIES} from "./taskOrganiser.js";
import BalanceWheel from "./BalanceWheel.jsx";
import {DIMENSIONS,EXAMPLE_POSITIONS} from "./balanceGeometry.js";

const previewViews=[["map","Map"],["calendar","Calendar"],["overview","Overview"],["tasks","Tasks"],["health","Health"]];
const sample=[["Sam","#22C55E"],["Alex","#EF4444"],["Lee","#3B82F6"],["Jo","#9333EA"],["Kim","#F97316"],["Pat","#06B6D4"]];

function MapSample({p}){
 return <svg className="ft-studio-preview-svg" viewBox="0 0 340 190" width="100%" role="img" aria-label="Example friendship map">
  <rect width="340" height="190" rx={p.scale.radiusCard} fill={p.background}/>
  {Array.from({length:13},(_,i)=><line key={"v"+i} x1={i*28} y1="0" x2={i*28} y2="190" stroke={p.grid} opacity=".45"/>)}
  {Array.from({length:8},(_,i)=><line key={"h"+i} x1="0" y1={i*28} x2="340" y2={i*28} stroke={p.grid} opacity=".45"/>)}
  {sample.map(([name,c],i)=>{const angle=i*Math.PI/3-Math.PI/2,x=170+Math.cos(angle)*104,y=95+Math.sin(angle)*64,k=identityColour(p,c);return <g key={name}><line x1="170" y1="95" x2={x} y2={y} stroke={k} strokeWidth="1.8" strokeDasharray="4 5"/><circle cx={x} cy={y} r="20" fill={p.surface} stroke={k} strokeWidth="2"/><text x={x} y={y+4} fontSize={p.scale.caption} fill={p.text} textAnchor="middle">{name}</text></g>})}
  <circle cx="170" cy="95" r="24" fill={p.surface} stroke={p.accent} strokeWidth="2"/><text x="170" y="100" fontSize={p.scale.body} fontWeight="700" fill={p.text} textAnchor="middle">Me</text>
 </svg>;
}
function CalendarSample({p}){
 const S=p.scale;
 return <div className="ft-studio-example" style={{background:p.background,border:"1px solid "+p.grid,borderRadius:S.radiusCard,padding:S.space}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:S.spaceSmall,marginBottom:S.space,fontSize:S.body}}><span aria-hidden="true">‹</span><strong>Saturday 12 December</strong><span aria-hidden="true">›</span></div>
  {Array.from({length:4},(_,i)=>{const [name,c]=[["Morning routine",p.routine],["Work",p.work],["Lunch with friends",p.social],["Gym",p.health]][i],a=identityPaint(p,c);return <div key={name} style={{display:"grid",gridTemplateColumns:"2.8em minmax(0,1fr)",alignItems:"center",gap:S.spaceSmall,paddingBlock:S.spaceSmall,borderTop:"1px solid "+p.grid}}><span style={{color:p.muted,fontSize:S.caption}}>{["08:00","10:00","12:00","16:00"][i]}</span><div style={{background:a.background,color:a.text,border:"1px solid "+a.color,borderInlineStart:"3px solid "+a.color,borderRadius:S.radiusButton,padding:S.space,fontSize:S.body,textAlign:"center"}}>{name}</div></div>})}
 </div>;
}
function TaskSample({p}){
 const S=p.scale;
 const taskCard=(title,id,item)=>{const c=TASK_CATEGORIES.find(x=>x.id===id)?.color||p.muted;return <div style={{background:p.surface,border:"1px solid "+p.grid,borderRadius:S.radiusCard,borderTop:"3px solid "+c,padding:S.space,minWidth:0}}><strong style={{display:"block",textAlign:"center",marginBottom:S.spaceSmall,fontSize:S.body}}>{title}</strong><div style={{display:"flex",alignItems:"center",gap:S.spaceSmall,fontSize:S.caption}}><span style={{width:13,height:13,borderRadius:"50%",border:"2px solid "+c,flexShrink:0}}/>{item}</div></div>};
 return <div className="ft-studio-example" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:S.space}}>
  <div style={{gridColumn:"1/-1"}}>{taskCard("Tasks","inbox","Book dentist")}</div>
  {taskCard("Now","now","Reply to Sam")}{taskCard("Today","sort","Go to gym")}{taskCard("Later","plan","Plan weekend")}{taskCard("Someday","whenever","Learn guitar")}
  <div style={{gridColumn:"1/-1"}}>{taskCard("Shopping","shopping","Oats and apples")}</div>
 </div>;
}
function HealthSample({p}){
 const S=p.scale,success=contrastRatio("#10b981",p.surface)>=4.5?"#10b981":p.text;
 return <div className="ft-studio-example" style={{display:"grid",gap:S.space}}>
  <DesignCard palette={p} style={{padding:S.space}}><div style={{display:"flex",justifyContent:"space-between",gap:S.space,flexWrap:"wrap"}}><strong>Daily nutrition</strong><span style={{color:success,fontSize:S.caption}}>12 pts this week</span></div><div style={{color:p.muted,fontSize:S.caption,marginTop:S.space}}>Doing well · Fruit and vegetables</div></DesignCard>
  <DesignCard palette={p} style={{padding:S.space}}><strong>Health</strong><div style={{color:p.muted,fontSize:S.caption,marginBlock:S.spaceSmall}}>70% health · 2/3 pts this week</div><div style={{height:7,background:p.grid,borderRadius:5}}><div style={{width:"70%",height:"100%",background:identityColour(p,p.health),borderRadius:5}}/></div></DesignCard>
 </div>;
}
export default function StudioPreview({palette:p}){
 const [view,setView]=useState("calendar"),[perfect,setPerfect]=useState(false);
 const S=p.scale||DESIGN_SCALE;
 const activeTab=view==="tasks"?"calendar":view;
 const colors=Object.fromEntries(DIMENSIONS.map(([id,label,c])=>[id,identityColour(p,c)]));
 return <section className="ft-studio-device-preview" style={{color:p.text,fontSize:S.body}}>
  <nav className="ft-studio-preview-choices" aria-label="Demo sections">{previewViews.map(([id,name])=><DesignButton key={id} palette={p} compact selected={view===id} aria-pressed={view===id} onClick={()=>setView(id)} style={{fontSize:S.caption,padding:S.spaceSmall}}><DesignIcon name={id==="tasks"?"calendar":id} size={S.iconSmall}/>{name}</DesignButton>)}</nav>
  <div className="ft-studio-example-content" style={{marginTop:S.space}}>
   {view==="map"?<MapSample p={p}/>:view==="calendar"?<CalendarSample p={p}/>:view==="tasks"?<TaskSample p={p}/>:view==="health"?<HealthSample p={p}/>:<div className="ft-studio-wheel-demo"><BalanceWheel positions={perfect?Object.fromEntries(DIMENSIONS.map(([key])=>[key,3])):EXAMPLE_POSITIONS} score={perfect?100:78} palette={p} colors={colors}/><label style={{display:"flex",alignItems:"center",gap:S.space,fontSize:S.caption,minHeight:S.touch}}><input type="checkbox" checked={perfect} onChange={e=>setPerfect(e.target.checked)}/>Preview perfect balance</label></div>}
  </div>
 </section>;
}
