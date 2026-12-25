import React from "react";
import {lifeSections,sectionId,sectionLabel} from "./lifeSections.js";
import {categoryColour} from "./appearance.js";
const areaStyle=(id,palette)=>({"--area-colour":palette?categoryColour(palette,id):"var(--ft-life-area-"+id+", "+categoryColour(null,id)+")"});
export function LifeAreaChips({areas=[],onChange,palette}){return <div role="group" aria-label="Life areas" className="ft-life-area-chips">{lifeSections.map(([id,label])=><button type="button" key={id} className="ft-life-area-chip" aria-pressed={areas.includes(id)} style={areaStyle(id,palette)} onClick={()=>onChange(areas.includes(id)?areas.filter(a=>a!==id):[...areas,id])}>{label}</button>)}</div>}
export function LifeAreaTags({areas=[],palette}){return <div className="ft-life-area-chips" aria-label="Associated life areas">{[...new Set(areas.filter(sectionId))].map(id=><span className="ft-life-area-tag" key={id} style={areaStyle(id,palette)}>{sectionLabel(id)}</span>)}</div>}
