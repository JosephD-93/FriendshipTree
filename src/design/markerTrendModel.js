import {markerNumber} from "./alignedHealthMarkers.js";
// Labcorp SI conversion table; NGSP/IFCC master equation for HbA1c.
// Display transforms only; canonical stored values and age-model inputs never change.
export const CONVERSION_SOURCE="https://www.labcorp.com/test-menu/resources/si-unit-conversion-table";
export const HBA1C_SOURCE="https://ngsp.org/ifccngsp.asp";
const opt=(unit,scale=1,offset=0)=>({unit,scale,offset});
const blood={
 albumin:[opt("g/dL",.1)],creatinine:[opt("mg/dL",1/88.4)],glucose:[opt("mg/dL",1/.0555)],
 crp:[opt("mg/dL",.1)],b12:[opt("pg/mL"),opt("pmol/L",.738)],
 vitd:[opt("ng/mL",.40066)],ferritin:[opt("ng/mL")],hba1c:[opt("%",.09148,2.152)],
 totalChol:[opt("mg/dL",1/.0259)],hdl:[opt("mg/dL",1/.0259)],ldl:[opt("mg/dL",1/.0259)],
 triglycerides:[opt("mg/dL",1/.0113)],tsh:[opt("µIU/mL")],wbc:[opt("×10³/µL")]
};
const bodyMass=new Set(["weight","fatMass","muscleMass","lean","waterMass","proteinMass","bone","ideal"]);
export function markerUnits(id,original){
 let alternatives=[];
 if(id.startsWith("known:"))alternatives=blood[id.slice(6)]||[];
 else if(bodyMass.has(id)&&original==="kg")alternatives=[opt("lb",1/.45359237),...(id==="weight"||id==="ideal"?[opt("st",1/(14*.45359237))]:[])];
 else if(id==="height"&&original==="cm")alternatives=[opt("in",1/2.54)];
 else if(id==="bmr"&&original==="kcal/day")alternatives=[opt("kJ/day",4.184)];
 return [opt(original),...alternatives.filter(x=>x.unit!==original)];
}
export function selectedUnit(id,original,preferred){const options=markerUnits(id,original);return options.find(x=>x.unit===preferred)||options[0]}
export function convertMarkerValue(value,transform){
 const v=markerNumber(value);return v===null?null:v*transform.scale+transform.offset;
}
export function convertMarkerReference(ref,transform){
 if(!ref)return null;
 const out={...ref};for(const k of ["lo","hi","median"])if(Number.isFinite(ref[k]))out[k]=convertMarkerValue(ref[k],transform);
 return out;
}
export function formatMarkerUnitValue(value,transform,originalDisplay){
 if(transform.scale===1&&transform.offset===0&&originalDisplay!==undefined)return originalDisplay;
 const v=convertMarkerValue(value,transform);if(v===null)return String(value);
 return String(Number(v.toPrecision(4)));
}
const finite=Number.isFinite;
const signature=p=>p.group||"";
const stamp=p=>Date.parse(p.time);
const comparableRef=(a,b)=>a&&b&&["clinical","laboratory"].includes(a.kind)&&a.kind===b.kind&&a.type===b.type&&a.lo===b.lo&&a.hi===b.hi&&!!a.upperExclusive===!!b.upperExclusive;
function distance(v,r){
 if(!r||!finite(r.lo))return null;
 if(r.type==="threshold")return Math.max(0,r.lo-v);
 if(r.type!=="band"||!finite(r.hi)||r.hi<=r.lo)return null;
 // Exact exclusive upper boundary is outside even when the numeric distance is zero.
 if(r.upperExclusive&&v===r.hi)return Number.EPSILON*Math.max(1,Math.abs(r.hi));
 return Math.max(0,r.lo-v,v-r.hi);
}
export function historyPoints(points=[]){
 return points.filter(p=>markerNumber(p.value)!==null&&finite(stamp(p))).map(p=>({...p,value:markerNumber(p.value)})).sort((a,b)=>stamp(a)-stamp(b));
}
export function markerTrend(points=[],latest){
 const all=historyPoints(points),v=markerNumber(latest?.value),t=stamp(latest||{});
 if(v===null||!finite(t))return null;
 // Do not choose an arbitrary reading from conflicting values at the latest timestamp.
 const same=all.filter(p=>stamp(p)===t&&signature(p)===signature(latest));
 if(same.some(p=>p.value!==v))return null;
 const prior=all.filter(p=>stamp(p)<t&&signature(p)===signature(latest));
 if(!prior.length)return null;
 const prev=prior.at(-1);
 if(prior.some(p=>stamp(p)===stamp(prev)&&p.value!==prev.value))return null;
 const delta=v-prev.value,ref=latest.reference,span=ref?.type==="band"&&ref.hi>ref.lo?ref.hi-ref.lo:Math.max(Math.abs(prev.value),Math.abs(v),.01);
 const magnitude=Math.abs(delta)/span;
 const size=10+12*Math.min(1,magnitude/.25);
 let tone="neutral",description="No established health direction";
 if(latest.comparable===true&&prev.comparable===true&&comparableRef(ref,prev.reference)){
  const a=distance(prev.value,ref),b=distance(v,ref);
  if(a!==null&&b!==null&&Math.abs(delta)>0){
   // Crossing from below to above the interval is not labelled an improvement.
   const crossed=ref.type==="band"&&((prev.value<ref.lo&&v>ref.hi)||(prev.value>ref.hi&&v<ref.lo));
   if(!crossed&&b<a){tone="better";description="Moved closer to the reference interval"}
   else if(!crossed&&b>a){tone="worse";description="Moved farther from the reference interval"}
   else if(a===0&&b===0)description="Both readings within the reference interval or above the screening cutoff";
  }
 }
 return {delta,size,direction:delta>0?"up":delta<0?"down":"flat",tone,description,previous:prev};
}
