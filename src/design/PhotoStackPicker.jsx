import React from "react";
import {photoStackSections} from "./photoAttendance.js";
export default function PhotoStackPicker({people,links,positions,zoom,renderPerson,visible}){
 const sections=photoStackSections(people,links,positions),radius=40*zoom,step=radius*1.5,rowStep=.75*Math.sqrt(3)*radius,width=radius*7.3;
 return <div className="ft-photo-stack-sections" aria-label="Read-only Stack Map people and group positions" style={{width}}>
 {sections.map(section=>{const xy=c=>({x:radius+c.col*step+(c.row%2?radius*.75:0),y:radius+c.row*rowStep}),byId=new Map(section.cells.map(c=>[c.person.id,c])),height=radius*2+Math.max(0,...section.cells.map(c=>c.row))*rowStep;
 if(!section.cells.some(c=>c.person.type!=="hub"&&visible(c.person)))return null;
 return <section key={section.id}><b>{section.label}</b><div className="ft-photo-stack-plane" style={{width,height}}><svg width={width} height={height} aria-hidden="true">{section.links.map((l,i)=>{const a=xy(byId.get(l.source)),b=xy(byId.get(l.target));return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeOpacity=".32" strokeWidth="1.5"/>})}</svg>{section.cells.map(c=>{const p=c.person,point=xy(c),style={position:"absolute",left:point.x,top:point.y,transform:"translate(-50%,-50%)",width:radius*1.46,height:radius*1.28,"--photo-stack-face":radius*.78+"px"};return p.type==="hub"?<span key={p.id} className="ft-photo-stack-hub" style={style}>{p.label}</span>:visible(p)?renderPerson(p,style):null})}</div></section>})}
 </div>;
}
