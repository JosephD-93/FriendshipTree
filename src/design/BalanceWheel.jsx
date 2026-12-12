import React,{useId} from "react";
import {DESIGN_SCALE,contrastRatio} from "./appearance.js";
import {BAND_NAMES,DIMENSIONS,CENTER,BOUNDARIES,OUTER_RADIUS,locate,gradientOpacity} from "./balanceGeometry.js";
function Marker({tier,color,background}){
  if(tier===0)return <g fill="none" stroke={color} strokeLinecap="round" strokeWidth="1.8"><path d="M-2.1 -6.66 A7 7 0 1 0 2.1 -6.66"/><path d="M0 -10.5V-2.5" strokeWidth="2.2"/><circle cy="1.3" r="1.5" fill={color} stroke="none"/></g>;
  if(tier===5)return <g><circle r="7" fill={color}/><rect x="-2" y="-10.5" width="4" height="9" rx="2" fill={color}/><path d="M0 -9V-2" stroke={background} strokeWidth="2" strokeLinecap="round"/><circle cy="1.5" r="1.35" fill={background}/></g>;
  return <g><circle r="7" stroke={color} strokeWidth="1.3" fill="none"/>{tier===1?<circle r="5.4" stroke={color} strokeWidth="1.15" fill="none"/>:<circle r={tier===4?5.6:4.15} fill={color}/>}</g>;
}
export default function BalanceWheel({positions,score,palette,colors={},onSelect,details={}}){
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const p=palette;
  const S=p.scale||DESIGN_SCALE;const factor=S.fontFactor||1;
  const {x:cx,y:cy}=CENTER;
  const points=DIMENSIONS.map(([key,label,color],index)=>({key,label,color:colors[key]||color,point:locate(positions?.[key],index),angle:-Math.PI/2+index*2*Math.PI/DIMENSIONS.length}));
  const valid=points.filter(d=>d.point);
  const all=valid.length===DIMENSIONS.length;
  const stops=[0,...Array.from({length:45},(_,i)=>BOUNDARIES[2]+i),OUTER_RADIUS];
  return <div style={{maxWidth:660,margin:"0 auto",background:p.background,color:p.text,borderRadius:S.radiusCard,padding:S.spaceSmall}}>
    <svg viewBox="0 0 440 420" width="100%" style={{display:"block",maxHeight:"68vh"}} role={onSelect?"group":"img"} aria-label={"Life balance wheel"+(Number.isFinite(score)?": "+Math.round(score)+" percent":"; score unavailable")}>
      <defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={OUTER_RADIUS}>{stops.map(r=><stop key={r} offset={r/OUTER_RADIUS} stopColor="#83C6A2" stopOpacity={.35*gradientOpacity(r)}/>)}</radialGradient></defs>
      <circle cx={cx} cy={cy} r={OUTER_RADIUS} fill={`url(#${id})`}/>
      {BOUNDARIES.map(r=><circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke={p.muted} strokeWidth=".7" opacity=".18"/>)}
      {all&&<polygon points={valid.map(({point})=>`${point.x},${point.y}`).join(" ")} fill={p.text} fillOpacity=".035" stroke={p.muted} strokeWidth="1.5" strokeLinejoin="round"/>}
      {points.map(d=>{const lx=cx+Math.cos(d.angle)*185,ly=cy+4+Math.sin(d.angle)*185;const band=d.point?BAND_NAMES[d.point.tier]:"No score";const info=details[d.key];const description=d.label+": "+band+(info?.over?"; possible over-focus":"");return <g key={d.key} role={onSelect?"button":undefined} tabIndex={onSelect?0:undefined} aria-label={onSelect?description:undefined} onClick={onSelect?()=>onSelect(d.key):undefined} onKeyDown={onSelect?e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(d.key)}}:undefined} style={onSelect?{cursor:"pointer"}:undefined}>
        {d.point&&<g transform={`translate(${d.point.x} ${d.point.y})`}>{onSelect&&<circle r="22" fill="transparent"/>}<circle r="9.5" fill={p.background}/><Marker tier={d.point.tier} color={d.color} background={p.background}/><title>{d.label}: {BAND_NAMES[d.point.tier]}</title></g>}
        {onSelect&&<rect x={lx-36} y={ly-24} width="72" height="44" fill="transparent"/>}
        <text x={lx} y={ly} textAnchor="middle" fontSize={Math.min(13,11.5*factor)} fontWeight="600" fill={contrastRatio(d.color,p.background)>=4.5?d.color:p.text}>{d.label}</text>
        <title>{description}</title>
      </g>})}
      <text x={cx} y={cy+13} textAnchor="middle" fontSize={40*factor} fontWeight="700" fill={contrastRatio("#C69A35",p.background)>=4.5?"#C69A35":p.text}>{Number.isFinite(score)?Math.round(score):"—"}</text>
    </svg>
    <svg viewBox="0 0 360 59" width="100%" role="img" aria-label="Six tier legend">{BAND_NAMES.map((name,tier)=><g key={name} transform={`translate(${30+tier*60} 23)`}><Marker tier={tier} color={p.accent} background={p.background}/><text y="27" textAnchor="middle" fontSize="9" fill={p.text}>{name}</text></g>)}</svg>
  </div>;
}
