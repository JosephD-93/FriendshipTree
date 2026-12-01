import React,{useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {Images} from "lucide-react";
import {photoProgressPercent} from "./photoProgress.js";
import "./PhotoProgressIndicator.css";
export default function PhotoProgressIndicator({progress,accent,darkMode}){
  const status=progress?.status;
  const [visibleKind,setVisibleKind]=useState(null);
  useEffect(()=>{
    if(!progress||status==="idle"||status==="error"){setVisibleKind(null);return;}
    if(status==="loading"){
      const timer=setTimeout(()=>setVisibleKind(progress.kind),180);
      return()=>clearTimeout(timer);
    }
    if(status==="complete"){const timer=setTimeout(()=>setVisibleKind(null),900);return()=>clearTimeout(timer);}
  },[status,progress?.kind]);
  if(!progress||status==="idle"||status==="error"||visibleKind!==progress.kind)return null;
  const percent=photoProgressPercent(progress),complete=status==="complete",indeterminate=!complete&&!(progress.total>0);
  const label=(progress.kind==="download"?"Downloading photos":progress.phase==="thumbnail"?"Preparing photo thumbnails":"Loading photos")+(complete?" complete":progress.total>0?" "+percent+"%":"");
  return createPortal(<div className={"ft-photo-progress"+(complete?" ft-photo-progress-complete":"")} style={{"--photo-accent":accent||"#10b981","--photo-bg":darkMode?"#172033":"#f8fafc","--photo-muted":darkMode?"#8b98aa":"#8794a3"}} title={label} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.total>0||complete?percent:undefined}>
    <svg viewBox="0 0 48 48" className={"ft-photo-progress-ring"+(indeterminate?" ft-photo-progress-indeterminate":"")} aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="none" stroke="var(--photo-muted)" strokeOpacity=".45" strokeWidth="3"/>
      <circle cx="24" cy="24" r="21" fill="none" stroke="var(--photo-accent)" strokeWidth="3" pathLength="100" strokeDasharray={indeterminate?"26 74":"100"} strokeDashoffset={indeterminate?0:100-percent} transform="rotate(-90 24 24)" className="ft-photo-progress-arc"/>
    </svg>
    <Images size={21} strokeWidth={1.8} aria-hidden="true"/>
  </div>,document.body);
}
