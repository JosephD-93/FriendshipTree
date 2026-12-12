import React,{useState} from "react";
import {DESIGN_SCALE,identityPaint,identityColour,onColour} from "./appearance.js";
import {DesignCard,DesignButton} from "./DesignControls.jsx";
import DesignIcon from "./DesignIcon.jsx";
export const STUDIO_PHONE={width:411,height:923};
const views=[["map","Map"],["calendar","Calendar"],["overview","Overview"],["add","Add"]];
const sample=[["Social","#22C55E"],["Health","#EF4444"],["Knowledge","#3B82F6"],["Creativity","#9333EA"],["Growth","#F97316"],["Rest","#06B6D4"]];
export default function StudioPreview({palette:p}){
 const [view,setView]=useState("calendar");
 const S=p.scale||DESIGN_SCALE;const f=S.fontFactor||1;const gap=S.space||8;
 const {width:W,height:H}=STUDIO_PHONE,navY=H-62;
 const label=(x,y,value,size=DESIGN_SCALE.body,fill=p.text,anchor="start",weight=400)=><text x={x} y={y} fontSize={Math.round(size*f)} fill={fill} textAnchor={anchor} fontWeight={weight}>{value}</text>;
 const rect=(x,y,w,h,fill=p.surface,stroke=p.grid,rx=S.radiusCard)=><rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={stroke}/>;
 const paint=(c)=>identityPaint(p,c);
 const event=(x,y,w,h,name,time,c)=>{const a=paint(c);return <g>{rect(x,y,w,h,a.background,a.color,S.radiusButton)}<rect x={x+1} y={y+4} width="3" height={h-8} rx="1.5" fill={a.color}/>{label(x+12,y+19,time,11,a.text)}{label(x+w/2,y+h/2+5,name,14,a.text,"middle",600)}</g>};
 return <DesignCard palette={p} style={{marginTop:12,padding:8}}>
 <strong>Live phone preview</strong><p style={{fontSize:12,color:p.muted,margin:"4px 0 8px"}}>Sample data only. Palette, colour, text and corner settings update the preview. Density adjusts supported controls and Overview card spacing. 411 × 923 reference viewport, scaled to fit.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:4,marginBottom:8}}>{views.map(([id,name])=><DesignButton key={id} palette={p} selected={view===id} aria-pressed={view===id} onClick={()=>setView(id)} style={{fontSize:S.caption,padding:S.spaceSmall}}><DesignIcon name={id} size={16}/>{name}</DesignButton>)}</div>
 <svg viewBox={"0 0 "+W+" "+H} width="100%" style={{display:"block",maxWidth:411,margin:"auto",borderRadius:18}} role="img" aria-label={view+" example screen"}>
 {rect(0,0,W,H,p.background,p.grid,18)}
 {label(17,27,"14:35",13)}{label(W-17,27,"Demo",12,p.muted,"end")}
 {view==="calendar"?<g>
 {["Daily","Weekly","Monthly","Timeline","Tasks"].map((name,i)=><g key={name}>{rect(5+i*81,42,79,40,i===0?p.background:p.frame,p.grid,S.radiusButton)}{label(44+i*81,67,name,12,i===0?p.accent:p.text,"middle",600)}</g>)}
 {label(20,112,"‹",24)}{label(W/2,111,"Saturday 12 December",16,p.text,"middle",600)}{label(W-20,112,"›",24,p.text,"end")}
 {Array.from({length:12},(_,i)=><g key={i}>{label(12,151+i*58,String(7+i).padStart(2,"0"),13,p.muted)}<line x1="42" y1={146+i*58} x2="399" y2={146+i*58} stroke={p.grid}/></g>)}
 {event(46,148,349,56,"Morning routine","07:00",p.routine)}
 {event(46,236,349,114,"Study","08:30",sample[2][1])}
 {event(46,437,349,85,"Lunch with friends","12:00",sample[0][1])}
 {event(46,642,349,85,"Gym","15:30",sample[1][1])}
 </g>:view==="overview"?<g>
 {label(16,62,"Overview",20,p.text,"start",700)}
 {sample.map(([name,c],i)=>{const a=paint(c),x=12+(i%2)*198,y=85+Math.floor(i/2)*(73+gap+2);return <g key={name}>{rect(x,y,189,73,a.background,a.color)}{label(x+12,y+22,name,14,a.text,"start",600)}{label(x+12,y+47,["3 connections","7h 30m sleep","45 min study","2 ideas","1 goal","1 film"][i],12,a.text)}</g>})}
 {rect(12,348,387,410)}{label(26,378,"Overall balance",18,p.text,"start",700)}
 {[40,80,120,150].map(r=><circle key={r} cx="205" cy="550" r={r} fill="none" stroke={p.grid}/>)}
 {sample.map(([name,c],i)=>{const a=i*Math.PI/3-Math.PI/2,x=205+Math.cos(a)*(95+i*5),y=550+Math.sin(a)*(95+i*5),color=identityColour(p,c);return <g key={name}><line x1="205" y1="550" x2={x} y2={y} stroke={color} strokeWidth="2"/><circle cx={x} cy={y} r="7" fill={color}/>{label(205+Math.cos(a)*157,554+Math.sin(a)*157,name,11,p.text,"middle")}</g>})}
 {label(205,558,"78",28,p.text,"middle",700)}
 </g>:<g>
 {Array.from({length:14},(_,i)=><line key={"v"+i} x1={i*32} y1="40" x2={i*32} y2={navY} stroke={p.grid} opacity=".35"/>)}
 {Array.from({length:26},(_,i)=><line key={"h"+i} x1="0" y1={40+i*32} x2={W} y2={40+i*32} stroke={p.grid} opacity=".35"/>)}
 {sample.map(([name,c],i)=>{const a=i*Math.PI/3-Math.PI/2,x=205+Math.cos(a)*128,y=425+Math.sin(a)*128,k=identityColour(p,c);return <g key={name}><line x1="205" y1="425" x2={x} y2={y} stroke={k} strokeWidth="2" strokeDasharray="4 5"/><circle cx={x} cy={y} r="31" fill={p.surface} stroke={k} strokeWidth="3"/>{label(x,y+4,["Sam","Alex","Lee","Jo","Kim","Pat"][i],12,p.text,"middle",600)}</g>})}
 <circle cx="205" cy="425" r="38" fill={p.surface} stroke={p.accent} strokeWidth="2"/>{label(205,430,"Me",16,p.text,"middle",700)}
 <circle cx="37" cy="655" r={S.floating/2} fill={p.surface} stroke={p.grid}/><path d="M26 654l11-10 11 10v10H26z" fill="none" stroke={p.accent} strokeWidth="1.8"/>
 {view==="add"&&<g><rect x="0" y="40" width={W} height={navY-40} fill="#000" opacity=".45"/>{["Person","Group","Contacts","Tracker"].map((name,i)=><g key={name}><circle cx="363" cy={450+i*(79+gap)} r={S.floating/2} fill={p.surface} stroke={p.grid}/><path transform={"translate(0 "+(-40+i*(79+gap))+")"} d={i===0?"M354 490h18m-9-9v18":i===1?"M352 495q11-20 22 0M356 483h14":i===2?"M354 480h18v20h-18z":"M351 490h7l4-7 4 14 4-7h5"} stroke={p.accent} strokeWidth="1.8" fill="none" strokeLinecap="round"/>{label(363,487+i*(79+gap),name,12,p.text,"middle",600)}</g>)}</g>}
 </g>}
 {rect(0,navY,W,62,p.frame,p.grid,0)}
 {views.map(([id,name],i)=><g key={id}>{id===view&&<rect x={i*W/4} y={navY} width={W/4} height="2" fill={p.accent}/>}<svg x={i*W/4+W/8-11} y={navY+10} width="22" height="22" viewBox="0 0 24 24" color={id===view?p.accent:p.muted}><DesignIcon name={id} size={24}/></svg>{label(i*W/4+W/8,navY+48,name,12,id===view?p.accent:p.muted,"middle")}</g>)}
 </svg>
 </DesignCard>;
}
