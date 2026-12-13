// Only use recorded, same-day values. Do not infer resting pulse from sleep or generic heart rate.
const dayOK=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
const inRange=(v,lo,hi)=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi;
export function assessmentSources(day,rows=[],native={},google={}){
 if(!dayOK(day))return {};
 const weight=[...rows].filter(r=>r?.localTime?.slice(0,10)===day&&inRange(r.values?.weight,20,350)).sort((a,b)=>a.localTime.localeCompare(b.localTime)).at(-1);
 const rhr=native?.[day]?.restingHeartRate,g=google?.[day]?.["daily-resting-heart-rate"];
 const out={};
 if(weight)out.weight={value:weight.values.weight,date:day,source:weight.source||"Recorded weight"};
 if(inRange(rhr,30,150))out.rhr={value:rhr,date:day,source:"Health Connect resting heart rate"};
 else if(inRange(g,30,150))out.rhr={value:g,date:day,source:"Google Health resting heart rate"};
 return out;
}
export function fillAssessment(draft,sources,{replace=false}={}){
 const next={...draft,sources:{...draft.sources}};
 for(const k of ["weight","rhr"]){const x=sources[k];if(x?.date===draft.date&&inRange(x.value,k==="rhr"?30:20,k==="rhr"?150:350)&&(replace||draft[k]==null||draft[k]==="")){if(k==="weight"&&String(next[k]??"")!==String(x.value))next.anthro="";next[k]=String(x.value);next.sources[k]=x;}}
 return next;
}
export function changeAssessment(draft,k,v){
 const next={...draft,[k]:v,sources:{...draft.sources}};
 if(k==="date"&&v!==draft.date){for(const f of ["weight","rhr","waist","anthro","frequency","intensity","duration"]){next[f]="";delete next.sources[f];}}
 else if(k==="weight"||k==="rhr"){delete next.sources[k];}
 if(["weight","height","waist","modelSex","anthroGroup"].includes(k)&&String(v)!==String(draft[k]??""))next.anthro="";
 return next;
}
