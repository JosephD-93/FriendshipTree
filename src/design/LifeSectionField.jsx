import React from "react";
import {lifeSections,sectionId} from "./lifeSections.js";
export default function LifeSectionField({value,onChange,style}){return <label style={style}>Life section<select value={sectionId(value)||""} onChange={e=>onChange(sectionId(e.target.value))}><option value="">Unassigned</option>{lifeSections.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
