import React,{useMemo,useState} from "react";
import {recognitionSummary} from "./recognitionEvidence.js";
import {weekTime} from "./calendarWeek.js";
export default function RecognitionEvidencePanel({day,stays,journeys,edits,onReview}){
 const [filter,setFilter]=useState("review");
 const summary=useMemo(()=>recognitionSummary({day,stays,journeys,edits}),[day,stays,journeys,edits]);
 const visible=summary.entries.filter(r=>filter==="all"||r.review);
 return <details className="ft-location-edit"><summary>Recognition evidence · {summary.review} to review</summary>
 <small>{summary.combined} combined stays or journeys · {summary.learned} learned journeys · {summary.corrections} saved corrections. Estimates are not automatically completed activities.</small>
 <div className="ft-location-row"><button type="button" aria-pressed={filter==="review"} onClick={()=>setFilter("review")}>Needs review</button><button type="button" aria-pressed={filter==="all"} onClick={()=>setFilter("all")}>All evidence</button></div>
 {!visible.length&&<small>No matching completed records for this day.</small>}
 {visible.map(r=><div key={r.id} className="ft-adventure-existing"><strong>{weekTime(r.start)}–{weekTime(r.end)} · {r.name}</strong><small>{r.review?"Needs review":"Recognised / estimated"}</small><small>{r.reasons.length?r.reasons.join(" · "):"No additional supporting evidence recorded"}</small>{Number.isFinite(r.estimatedGapMinutes)&&r.estimatedGapMinutes>0&&<small>{r.estimatedGapMinutes} estimated gap minutes</small>}<button type="button" onClick={()=>onReview(r.id)}>Review record</button></div>)}
 </details>;
}
