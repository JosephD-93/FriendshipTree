import React from "react";
import {Minimize2,Maximize2} from "lucide-react";

export default function CalendarCompressionButton({compressed,onToggle,disabled=false}){
 const Icon=compressed?Maximize2:Minimize2;
 const label=compressed?"Expand full timetable":"Compress to activities";
 return <button type="button" aria-label={label} title={label} aria-pressed={compressed} disabled={disabled} onClick={onToggle}><Icon size={23}/></button>;
}
