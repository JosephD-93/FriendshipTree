import React from "react";

// Destination layout, not fullscreen: a large timed block and two short
// lines versus three equally sized activity cards, based on the user's sketch.
export function CalendarTimeLayoutIcon({compact=false,size=23}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  <rect x="2" y="1.75" width="20" height="20.5" rx="3"/>
  {compact?<><rect x="5.2" y="5" width="13.6" height="3.4" rx=".8"/><rect x="5.2" y="10.3" width="13.6" height="3.4" rx=".8"/><rect x="5.2" y="15.6" width="13.6" height="3.4" rx=".8"/></>:<><rect x="5.2" y="5" width="13.6" height="9.2" rx="1"/><path d="M5.5 16.8h13M5.5 19.2h13"/></>}
 </svg>;
}
export default function CalendarCompressionButton({compressed,onToggle,disabled=false}){
 const label=compressed?"Expand full timetable":"Compress to activities";
 return <button type="button" aria-label={label} title={label} aria-pressed={compressed} disabled={disabled} onClick={onToggle}><CalendarTimeLayoutIcon compact={!compressed}/></button>;
}
