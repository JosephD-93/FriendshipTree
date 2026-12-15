import React from "react";
import {Info,Plus} from "lucide-react";
import "./LogControls.css";

export function BacteriumIcon({size=24,...props}){
 return <svg width={size} height={size} viewBox="-7 -4 43 43" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d="M5 10C1 14 2 20 6 23C10 27 15 25 19 21L26 13C29 9 27 4 23 2C19 0 15 3 12 6Z"/><path d="M7 24C3 28 12 30 6 34 M3 17C-3 20 1 25 -2 28 M17 23C15 29 23 28 20 33 M8 16L11 13 M15 17L18 14 M20 7L22 9"/></svg>;
}
export function AddLogIcon({icon:Icon}){
 return <span className="ft-add-log-symbol" aria-hidden="true"><Icon size={28}/><span className="ft-add-log-plus"><Plus size={17} strokeWidth={3}/></span></span>;
}
export function LogInfo({label="More information",children}){
 return <details className="ft-log-info"><summary aria-label={label} title={label}><Info size={19} aria-hidden="true"/></summary><div className="ft-log-info-body">{children}</div></details>;
}
