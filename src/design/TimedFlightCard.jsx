import React from "react";
import {Plane} from "lucide-react";
import {durationMinutes,flightStatus,zonedParts} from "./travelTimeModel.js";
export default function TimedFlightCard({card:c,palette:p,top,height,onOpen,position,density="important"}){
 const f=c.flight,start=zonedParts(f.startMs,f.departureZone),end=zonedParts(f.endMs,f.arrivalZone),total=Math.round(durationMinutes(f)),duration=Math.floor(total/60)+"h "+total%60+"m";
 const from=c.continuesFrom?"↑ Previous day":start.time+" · "+f.origin,to=c.continuesTo?"Next day ↓":end.time+" · "+f.destination;
 const roomy=height>=74&&density!=="necessary",medium=height>=47,short=height>=28;
 const homeEnd=zonedParts(f.endMs,"Europe/London"),originEnd=zonedParts(f.endMs,f.departureZone),dayDelta=Math.round((Date.parse(end.day+"T00:00Z")-Date.parse(start.day+"T00:00Z"))/86400000),dayChange=Number.isFinite(dayDelta)&&dayDelta!==0;
 const detail=density==="all"&&height>=115,showReference=density!=="necessary"&&height>=95&&f.departureZone!==f.arrivalZone;
 const line={overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",minWidth:0,lineHeight:1.15};
 return <button type="button" data-activity aria-label={c.title+" "+f.number+" "+duration+" "+from+" "+to+" "+flightStatus(f)} onClick={onOpen} title={from+" → "+to+" · "+f.number+" · "+duration} className="ft-daily-flight-card" data-ft-snow-surface style={{position:"absolute",top,height,left:"calc("+c.lane/c.lanes*100+"% + 2px)",width:"calc("+100/c.lanes+"% - 4px)",...position,boxSizing:"border-box",borderRadius:8,background:p.surface,color:p.text,border:"2px solid "+p.grid,overflow:"hidden",display:"grid",gridTemplateRows:roomy?"min-content minmax(0,1fr) min-content":medium?"min-content minmax(0,1fr) min-content":short?"minmax(0,1fr) min-content":"minmax(0,1fr)",alignItems:"center",gap:roomy?2:0,padding:height<28?"0 3px":"2px 4px",fontSize:10,touchAction:"pan-y",textAlign:"center"}}>
 {medium&&<span style={{...line,textAlign:"left",color:c.continuesFrom?p.muted:start.colour,fontSize:roomy?11:9}}>{from}</span>}
 <span style={{display:"flex",alignItems:"center",justifyContent:"center",gap:4,minWidth:0,minHeight:0,overflow:"hidden"}}><Plane size={roomy?16:12} style={{flexShrink:0}}/><span style={{display:"grid",minWidth:0,overflow:"hidden",gap:1}}><b style={{...line,fontSize:roomy?14:height>=47?11:10}}>{c.title}</b>{roomy&&<span style={{...line,fontSize:10,color:p.muted}}>{f.number} · {duration}</span>}{showReference&&<span style={{...line,fontSize:9,color:p.muted}}>{homeEnd.time} UK{detail&&f.departureZone!=="Europe/London"?" · "+originEnd.time+" origin":""}</span>}{detail&&<span style={{...line,fontSize:9,color:p.muted}}>{[f.terminal&&"T"+String(f.terminal).replace(/^T/i,""),f.seat&&"Seat "+f.seat].filter(Boolean).join(" · ")}</span>}</span></span>
 {medium?<span style={{...line,textAlign:"right",color:c.continuesTo?p.muted:end.colour,fontSize:roomy?11:9}}>{to}{!c.continuesTo&&dayChange?" "+(dayDelta>0?"+":"")+dayDelta+"d":""}</span>:short?<span style={{...line,fontSize:9,color:p.muted}}>{c.continuesFrom?"↑ ":start.time+"–"}{c.continuesTo?" ↓":end.time}</span>:null}
 </button>;
}
export {TimedFlightCard};
