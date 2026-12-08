import React,{useMemo,useState} from "react";
import {learnedRoutines,approveLearnedRoutine} from "./routineLearning.js";
import {readTemplates,saveTemplates,durationLabel} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
export default function RoutineLearningPanel({tasks=[],events=[],places=[],templates=[]}){
 const [notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[modes,setModes]=useState({});
 const profiles=useMemo(()=>learnedRoutines({tasks,events,places,templates}),[tasks,events,places,templates,revision]);
 const approve=p=>{try{const mode=modes[p.key]||"suggest";if(!window.confirm("Save a learned rule for "+p.title+" at "+p.placeName+"? Existing activities are unchanged."))return;
 const next=approveLearnedRoutine(readTemplates(localStorage),p,mode,"learned:"+(globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2)));saveTemplates(localStorage,next);window.dispatchEvent(new Event(TEMPLATE_EVENT));setRevision(v=>v+1);setNotice("Saved "+p.title+" activity rule.");}catch(e){setNotice(e.message)}};
 return <details className="ft-location-edit"><summary>Learned activities ({profiles.length})</summary><small>Learn from completed activities with a recognised location on at least three separate days in the last 90 days. Review recommendations before creating or changing an activity rule. Existing routine targets are retained.</small>
 {!profiles.length&&<small>No new reliable patterns yet. Confirm your recorded activities to teach the app.</small>}
 {profiles.map(p=><div key={p.key} className="ft-adventure-existing"><strong>{p.title} · {p.placeName}</strong><small>{p.count} confirmed days · Usually {durationLabel(p.typical)} · Range {p.min}–{p.max} min</small><small>{p.conditions.startTime?"Typical time window "+p.conditions.startTime+"–"+p.conditions.endTime:"Variable times"} · Observed {p.weekdays.map(d=>["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d]).join(", ")}</small><label>Future handling<select value={modes[p.key]||"suggest"} onChange={e=>setModes(m=>({...m,[p.key]:e.target.value}))}><option value="suggest">Suggest for review</option><option value="automatic">Add automatically, awaiting confirmation</option><option value="off">Disabled / manual only</option></select></label><button type="button" onClick={()=>approve(p)}>{p.templateId?"Update existing rule":"Create learned activity rule"}</button></div>)}
 {notice&&<small role="status">{notice}</small>}</details>;
}
