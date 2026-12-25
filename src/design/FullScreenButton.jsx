import React from "react";
import {Maximize,Minimize} from "lucide-react";

// Four corners only; no arrows or time-layout blocks.
export default function FullScreenButton({expanded=false,onToggle,label,disabled=false,size=23}){
 const Icon=expanded?Minimize:Maximize;
 const text=label||(expanded?"Exit full screen":"Enter full screen");
 return <button type="button" className="ft-fullscreen-control" aria-label={text} title={text} aria-pressed={expanded} disabled={disabled} onClick={onToggle}><Icon size={size} aria-hidden="true"/></button>;
}
