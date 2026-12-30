import {associatedSections,activitySectionFields} from "./lifeSections.js";
export const LIFE_HEX=["health","social","mind","knowledge","creativity","growth"];
export const hexDots=Array.from({length:6},(_,i)=>({x:18+11*Math.cos((i*60-90)*Math.PI/180),y:18+11*Math.sin((i*60-90)*Math.PI/180)}));
export function toggleActivitySection(draft,id){const ids=associatedSections(draft);return activitySectionFields(ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);}
export function editorTitle(kind,editing,draft,endpoint){return editing?draft.startTime||draft.endTime?"Edit activity":"Edit all-day activity":kind==="routine"?"Routine":kind==="event"?"Activity":endpoint==="deadline"?"Task with deadline":draft.startTime?"Scheduled task":"Task";}
export function mapsSearchUrl(address){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(String(address||"").trim());}
