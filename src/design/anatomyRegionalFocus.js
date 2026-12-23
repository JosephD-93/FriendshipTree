import {MUSCLE_GROUPS} from "./muscleTrainingModel.js";
import {anatomyLocation} from "./muscleAnatomyLayers.js";

// Use the same catalogue as the exercise model so new muscle heads cannot
// silently disappear from the regional navigation.
export const REGIONAL_GROUPS=[["full","Full body",[]],...MUSCLE_GROUPS];
const groups=new Map(MUSCLE_GROUPS.map(([id,,heads])=>[id,heads.map(([h])=>h)]));
export function preferredFocusGroup(band){
 let best="full",score=0;
 for(const [id] of MUSCLE_GROUPS){const n=band(id)||0;if(n>score){best=id;score=n;}}
 return best;
}
export function focusAngle(group,head,headBand=()=>0){
 const heads=groups.get(group)||[];
 const selected=heads.includes(head)?head:heads.reduce((best,id)=>!best||(headBand(id)||0)>(headBand(best)||0)?id:best,null);
 return anatomyLocation(selected)?.side||"front";
}
// Every angle has its own projected layer bounds. Crop the original composite
// (including surrounding inactive structures and skeleton); never stretch or
// redraw anatomy. Keep the entire selected group, even when isolating a head.
export function regionCrop(view,width,height,group){
 const full={x:0,y:0,w:width,h:height,available:group==="full"};
 if(group==="full")return full;
 const ids=groups.get(group)||[];
 const layers=(view?.layers||[]).filter(l=>ids.includes(l.role));
 if(!layers.length)return full;
 const x0=Math.min(...layers.map(l=>l.x)),y0=Math.min(...layers.map(l=>l.y));
 const x1=Math.max(...layers.map(l=>l.x+l.w)),y1=Math.max(...layers.map(l=>l.y+l.h));
 const pad=Math.max(8,Math.ceil(Math.max(x1-x0,y1-y0)*.12));
 const x=Math.max(0,x0-pad),y=Math.max(0,y0-pad);
 const right=Math.min(width,x1+pad),bottom=Math.min(height,y1+pad);
 return {x,y,w:right-x,h:bottom-y,available:true};
}
