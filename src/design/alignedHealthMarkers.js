// Presentation only: no new clinical thresholds and no changes to saved results.
const finite=Number.isFinite;
const numberPattern="[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?";
const exactNumber=new RegExp("^"+numberPattern+"$");
const printedRange=new RegExp("^\\s*("+numberPattern+")\\s*(?:–|—|-|\\bto\\b)\\s*("+numberPattern+")\\s*$","i");
export function markerNumber(value){
 if(finite(value))return value;
 if(typeof value!=="string"||!exactNumber.test(value.trim()))return null;
 const n=Number(value);return finite(n)?n:null;
}
// Only use explicitly recorded, two-sided numeric intervals. Censored or qualitative
// results and free-text limits must remain unclassified, not coerced into numbers.
export function laboratoryMarkerReference(reading){
 if(!reading)return null;
 let lo=markerNumber(reading.lo),hi=markerNumber(reading.hi);
 if(lo===null||hi===null){
  if(typeof reading.reference!=="string")return null;
  const match=printedRange.exec(reading.reference);if(!match)return null;
  lo=markerNumber(match[1]);hi=markerNumber(match[2]);
 }
 if(lo===null||hi===null||hi<=lo)return null;
 return {kind:"laboratory",type:"band",lo,hi,evidence:reading.evidence};
}
export function markerStatus(value,ref){
 const v=markerNumber(value);
 if(v===null||!ref)return "No applicable numeric comparison";
 if(ref.type==="threshold"&&finite(ref.lo))return v<ref.lo?"Below screening threshold":"At or above screening threshold";
 if(ref.type==="median"&&finite(ref.median))return v===ref.median?"At comparison median":v<ref.median?"Below comparison median":"Above comparison median";
 if(ref.type!=="band"||!finite(ref.lo)||!finite(ref.hi)||ref.hi<=ref.lo)return "No applicable numeric comparison";
 const below=v<ref.lo,above=v>ref.hi||ref.upperExclusive===true&&v===ref.hi;
 if(ref.kind==="laboratory")return below?"Below laboratory interval":above?"Above laboratory interval":"Within laboratory interval";
 if(ref.kind==="personal")return below?"Below typical variation":above?"Above typical variation":"Within typical variation";
 if(ref.kind==="population")return below?"Below P5":above?"Above P95":"Within population P5–P95";
 return below?"Below comparison band":above?"Above comparison band":"Within comparison band";
}
// A range flag is not a severity or diagnosis. A one-sided screening threshold
// cannot establish health above the cutoff. Descriptive distributions stay neutral.
export function markerTone(value,ref){
 const v=markerNumber(value);if(v===null||!ref||!["clinical","laboratory"].includes(ref.kind))return "neutral";
 if(ref.type==="threshold"&&finite(ref.lo))return v<ref.lo?"outside":"neutral";
 if(ref.type!=="band"||!finite(ref.lo)||!finite(ref.hi)||ref.hi<=ref.lo)return "neutral";
 return v<ref.lo||v>ref.hi||ref.upperExclusive===true&&v===ref.hi?"outside":"within";
}
const clamp=x=>Math.max(2,Math.min(98,x));
export function alignedMarkerGeometry(value,ref){
 const v=markerNumber(value);if(!ref)return null;
 if(ref.type==="threshold"&&finite(ref.lo)){
  const span=Math.max(Math.abs(ref.lo),.1);
  return {centre:ref.lo,line:50,pos:v===null?null:clamp(50+50*(v-ref.lo)/span)};
 }
 if(ref.type==="median"&&finite(ref.median)){
  const span=Math.max(Math.abs(ref.median)*.25,.1);
  return {centre:ref.median,line:50,pos:v===null?null:clamp(50+50*(v-ref.median)/span)};
 }
 if(ref.type!=="band"||!finite(ref.lo)||!finite(ref.hi)||ref.hi<=ref.lo)return null;
 // Midpoint unless the source supplies a median. Piecewise scaling keeps
 // the median on the shared centreline even for asymmetric reference bands.
 const centre=finite(ref.median)&&ref.median>ref.lo&&ref.median<ref.hi?ref.median:(ref.lo+ref.hi)/2;
 const pos=v===null?null:clamp(v<=centre?50-25*(centre-v)/(centre-ref.lo):50+25*(v-centre)/(ref.hi-centre));
 return {centre,line:50,pos};
}
export function markerReferenceLabel(ref){
 if(!ref)return "No numeric reference";
 return {clinical:"Clinical reference",laboratory:"Laboratory interval",research:"Research comparison",population:"Population P5–P95",personal:"Personal history",manufacturer:"Manufacturer reference",custom:"Personal target"}[ref.kind]||"Reference";
}
