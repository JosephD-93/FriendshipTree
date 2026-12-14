import React from "react";
import {DRINKS} from "./drinkPresets.js";
const originals={coffee:"#997454",tea:"#779966",juice:"#E5A04D",fizzy:"#819FAE",water:"#78A7C8"};
const themeRoles={coffee:"social",tea:"routine",juice:"accent",fizzy:"health",water:"work"};
export function drinkColour(key,p={}){
 return p.habitIconMode==="monochrome"?(p.text||"#CBD5E1"):p.habitIconMode==="theme"?(p[themeRoles[key]]||p.accent||originals[key]):originals[key]||p.accent||"#8099AE";
}
// Geometry matches the agreed icon set, scales without bitmap assets.
export default function DrinkIcon({kind,size=1,palette:p={},width=44}){
 const c=drinkColour(kind,p),n=Math.max(1,Math.min(3,size+1)),items=Array.from({length:n},(_,j)=>({x:32+(j-(n-1)/2)*12,y:n===3&&j===1?28:35}));
 const light=p.surface||"#F3EEE8";
 return <svg viewBox="0 0 64 56" width={width} height={width*56/64} aria-hidden="true" style={{display:"block",flexShrink:0}}>
 {["coffee","tea"].includes(kind)?<>
 <path d="M49 13H54Q63 13 60 23Q58 30 49 30" fill="none" stroke={c} strokeWidth="2.3"/>
 <path d="M9 9H50V33Q50 45 38 45H21Q9 45 9 33Z" fill={c} fillOpacity=".13" stroke={c} strokeWidth="2.3" strokeLinejoin="round"/>
 {items.map(({x,y},j)=><g key={j} transform={"translate("+(x-3)+" "+(y-7)+") rotate(30)"}>
 {kind==="coffee"?<><ellipse rx="5.3" ry="8.8" fill={c}/><path d="M0 -7Q-3.5 -3 0 0T0 7" fill="none" stroke={light} strokeWidth="1.3"/></>:<><path d="M0 9Q-12 -1 0 -11Q12 0 0 9Z" fill={c}/><path d="M0 7V-8" fill="none" stroke={light} strokeWidth="1.1"/></>}
 </g>)}</>:kind==="fizzy"?<>
 <path d="M38 30L43 9L53 4" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round"/>
 {n<3?<><rect x="20" y={n===1?21:11} width="24" height={n===1?25:35} rx="4" fill={c} fillOpacity=".45" stroke={c} strokeWidth="2"/><path d={"M21 "+(n===1?25:15)+"H43M21 41H43"} stroke={c} strokeWidth="1.4"/></>:<><path d="M27 9H37V17Q45 22 45 29V41Q45 46 40 46H24Q19 46 19 41V29Q19 22 27 17Z" fill={c} fillOpacity=".45" stroke={c} strokeWidth="2"/><rect x="26" y="4" width="12" height="6" rx="1.5" fill={c}/><path d="M20 29H44M20 38H44" stroke={c} strokeWidth="1.3"/></>}</>:<>
 {kind==="juice"&&<path d="M42 36L47 8L56 4" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round"/>}
 <path d="M9 12H54L49 46H14Z" fill={c} fillOpacity=".13" stroke={c} strokeWidth="2" strokeLinejoin="round"/>
 {items.map(({x,y},j)=><g key={j} transform={"translate("+x+" "+y+")"}>{kind==="juice"?<><circle r="7.2" fill={c}/><path d="M0 -7Q0 -13 7 -10Q6 -7 0 -7" fill={p.habitIconMode==="original"||!p.habitIconMode?"#779966":c}/><circle cx="-2.5" cy="-2" r="1" fill={light}/></>:<path d="M0 -10C-2 -5 -7 0 -6 4C-5 12 5 12 6 4C7 0 2 -5 0 -10Z" fill={c}/>}</g>)}</>}
 </svg>;
}
