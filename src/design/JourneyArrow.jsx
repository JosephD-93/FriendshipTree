import React from "react";
import {ArrowDown,Bike,CarFront,Bus,TrainFront} from "lucide-react";
import {WALKING_STEPS,RUNNING_STEPS,journeyArrowLayout} from "./journeyArrowModel.js";
import "./JourneyArrow.css";
const transport={cycling:Bike,car:CarFront,vehicle:CarFront,bus:Bus,train:TrainFront};
export function JourneyModeIcon({mode,size=18,className=""}){
 if(mode==="walking"||mode==="running"){
  const running=mode==="running",steps=running?RUNNING_STEPS:WALKING_STEPS;
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">{steps.map((step,i)=><g key={i} transform={`translate(${step.x} ${step.y}) rotate(${step.angle}) scale(${running?.72:1})`}><rect x="-2.1" y="-5.6" width="4.2" height="4.2" rx="1.5"/><path d="M-2.7 0 Q-3.3 2.8 -2.5 4.7 Q0 7 2.5 4.7 Q3.3 2.8 2.7 0 Z"/></g>)}</svg>;
 }
 if(mode==="scooter")return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M5 18h8l4-10-3-3h-3M10 10H5l-2 4h7l3 4M17 8l3 3"/></svg>;
 const Icon=transport[mode]||ArrowDown;return <Icon size={size} className={className} aria-hidden="true" strokeWidth={1.8}/>;
}
export function RoundedArrowhead({expanded=false,size=14}){return <svg width={size} height={size*10/14} viewBox="0 0 14 10" fill="currentColor" aria-hidden="true" focusable="false" style={{display:"inline-block",flexShrink:0,transform:expanded?"rotate(180deg)":undefined}}><path d="M2 1.5 H12 Q13.5 1.5 12.6 2.8 L8.1 8.8 Q7 10 5.9 8.8 L1.4 2.8 Q.5 1.5 2 1.5 Z"/></svg>}
export function JourneyArrow({mode="unknown",height,provider}){
 const {showIcon,short}=journeyArrowLayout(mode,height);
 return <span className={"ft-journey-arrow"+(showIcon?" has-mode":"")+(short?" short":"")} aria-hidden="true">
  {showIcon?<><span className="ft-journey-stem upper"/><JourneyModeIcon mode={mode} size={18} className="ft-journey-mode-icon"/>{provider==="Grab"&&<span className="ft-journey-grab" title="Grab">Grab</span>}<span className="ft-journey-stem lower"/></>:<span className="ft-journey-stem full"/>}
  <svg className="ft-journey-arrowhead" viewBox="0 0 14 10" width="14" height="10" fill="currentColor" aria-hidden="true" focusable="false"><path d="M2 1.5 H12 Q13.5 1.5 12.6 2.8 L8.1 8.8 Q7 10 5.9 8.8 L1.4 2.8 Q.5 1.5 2 1.5 Z"/></svg>
 </span>;
}
