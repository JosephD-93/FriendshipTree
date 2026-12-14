import {HEALTH_EVIDENCE} from "./healthReferenceEvidence.js";
import {derivedComposition} from "./bodyComposition.js";
// All references are comparisons, never optimal targets. No inferred sex or study population.
export const BODY_REFERENCE_PROFILE_KEY="ft_body_reference_profile_v1";
const checked="2026-12-14";
export const BODY_EVIDENCE={
 fat:{kind:"Research reference",organisation:"Gallagher et al. / American Journal of Clinical Nutrition",reference:"2000 · Table 3, four-compartment model",year:"2000",published:"2000-09",checked,url:"https://pubmed.ncbi.nlm.nih.gov/10966886/",secondary:"https://zakboekdietetiek.nl/wp-content/uploads/2015/11/Am-J-Clin-Nutr-2000-Gallagher-694-701.pdf#page=6",secondaryLabel:"Original table",scope:"Provisional body-fat estimates at BMI boundaries 18.5 and 25, not outcome-validated healthy targets. Study groups and measurement methods matter. Fitdays BIA is not the four-compartment method."},
 ffmi:{kind:"Clinical screening threshold",organisation:"Global Leadership Initiative on Malnutrition (GLIM)",reference:"2019 consensus · 2025 update, Table 2",year:"2019",updated:"2025",checked,url:"https://doi.org/10.1002/jpen.2756",scope:"Example preliminary low FFMI thresholds by BIA: men below 17, women below 15 kg/m². Cutoffs should be device-, sex- and population-specific. Not an optimum or upper limit; not a diagnosis alone. Consumer scales may differ from validated BIA."},
 fmi:{kind:"Research reference",organisation:"Schutz, Kyle & Pichard / University of Lausanne",reference:"2002 population percentiles · P5, P50, P95",year:"2002",published:"2002-07",checked,url:"https://pubmed.ncbi.nlm.nih.gov/12080449/",secondary:"https://nutritionalassessment.nl/new/wp-content/uploads/2025/09/NAP-SOP-SFBIA-versie8.pdf#page=23",secondaryLabel:"NAP reproduced percentile table",scope:"Swiss Caucasian reference population; BIA, not a clinical healthy range. The interval contains the middle 90% of that sample; median is not a target. No extrapolation beyond age 74 in this implementation."},
 bia:{kind:"Measurement methodology",organisation:"Expert-endorsed body composition methodology guide / AJCN",reference:"2026 body composition assessment standards",year:"2026",published:"2026-05",checked,url:"https://pubmed.ncbi.nlm.nih.gov/41864542/",scope:"Device-specific equations, measurement conditions and hydration affect estimated composition. Personal comparison is descriptive, not a clinical reference."},
 bone:{kind:"Clinical methodology",organisation:"International Society for Clinical Densitometry (ISCD)",reference:"Adult Official Positions",year:"2023",updated:"2023-08-24",checked,url:"https://iscd.org/official-positions-2023/",scope:"DXA bone mineral density and its age-appropriate scores cannot be substituted with Fitdays estimated bone mass in kg."},
 visceral:{...HEALTH_EVIDENCE.waist,scope:"Waist-to-height ratio is a separate clinical risk indicator, not a conversion or reference for Fitdays proprietary visceral-fat index. See the waist guidance in the health assessment."},
 skeletal:{kind:"Clinical methodology",organisation:"European Working Group on Sarcopenia in Older People (EWGSOP2)",reference:"2019 consensus; correction July 2019",year:"2019",updated:"2019-07",checked,url:"https://doi.org/10.1093/ageing/afy169",scope:"Appendicular skeletal muscle mass and strength are different from Fitdays whole-body skeletal muscle percentage. These clinical thresholds cannot be applied to this reading."}
};
const groups=["African American","Asian","White"];
export const FAT_GROUPS=groups;
const fatTable={
 men:[[[8,20],[13,23],[8,21]],[[9,22],[13,24],[11,23]],[[11,23],[14,24],[13,25]]],
 women:[[[20,32],[25,35],[21,33]],[[21,34],[25,36],[23,35]],[[23,35],[26,36],[25,38]]]
};
// NAP reproduction of Schutz, P5/P50/P95. Use only explicit comparison selection.
const fmiTable={men:[[2.2,4,7],[2.5,4.8,7.9],[2.8,5.7,9.3]],women:[[3.5,5.5,8.7],[3.4,5.9,9.9],[4.5,8.3,13.5]]};
const finite=Number.isFinite;
export function readReferenceProfile(storage=localStorage){try{return JSON.parse(storage.getItem(BODY_REFERENCE_PROFILE_KEY)||"{}")||{}}catch{return {}}}
export function cleanReferenceProfile(p={}){
 const height=Number(p.height),age=Number(p.age);
 return {height:p.height!==""&&finite(height)&&height>=100&&height<=230?height:"",age:p.age!==""&&Number.isInteger(age)&&age>=18&&age<=110?age:"",sex:["men","women"].includes(p.sex)?p.sex:"",group:groups.includes(p.group)?p.group:"",population:p.population===true,mode:["evidence","personal","manufacturer","custom"].includes(p.mode)?p.mode:"evidence"};
}
// Derived views only; never modify imported records. Fixed adult height is explicitly entered.
export function bodyReferenceRows(rows,p={}){
 const h=cleanReferenceProfile(p).height;
 return rows.map(r=>{const values=derivedComposition(r);if(h&&finite(values.lean)&&values.lean>=0)values.ffmi=values.lean/(h/100)**2;if(h&&finite(values.fatMass)&&values.fatMass>=0)values.fmi=values.fatMass/(h/100)**2;return {...r,values};});
}
const band=(lo,hi,evidence,kind="research",centre=(lo+hi)/2)=>({lo,hi,centre,evidence,kind});
export function scientificBand(key,row,p={}){
 p=cleanReferenceProfile(p);const age=p.age,sex=p.sex,v=row?.values||{};
 if(key==="bmi"&&age!==""&&age>=18)return {...band(18.5,25,HEALTH_EVIDENCE.bmi,"clinical"),upperExclusive:true};
 if(["fat","fatMass","lean"].includes(key)&&age>=20&&age<=79&&p.group&&sex){
  const [lo,hi]=fatTable[sex][Math.floor((age-20)/20)][groups.indexOf(p.group)];
  const evidence={...BODY_EVIDENCE.fat,scope:BODY_EVIDENCE.fat.scope+" Selected study group: "+p.group+"; age "+(20+20*Math.floor((age-20)/20))+"–"+(39+20*Math.floor((age-20)/20))+". "+(key==="fat"?"":"Mass band calculated from same-session weight, not an independent reference.")};
  if(key==="fat")return {...band(lo,hi,evidence),upperExclusive:true};
  if(finite(v.weight)&&v.weight>0)return key==="fatMass"?{...band(v.weight*lo/100,v.weight*hi/100,evidence),upperExclusive:true}:{...band(v.weight*(1-hi/100),v.weight*(1-lo/100),evidence),lowerExclusive:true};
 }
 if(key==="ffmi"&&age>=18&&sex)return {kind:"threshold",threshold:sex==="men"?17:15,evidence:BODY_EVIDENCE.ffmi};
 if(key==="fmi"&&p.population&&age>=18&&age<=74&&sex){const [lo,mid,hi]=fmiTable[sex][age<=34?0:age<=54?1:2];return band(lo,hi,BODY_EVIDENCE.fmi,"population",mid)}
 return null;
}
const quantile=(sorted,q)=>{const i=(sorted.length-1)*q,j=Math.floor(i);return sorted[j]+(sorted[Math.min(j+1,sorted.length-1)]-sorted[j])*(i-j)};
const historyEvidence=key=>{
 const e=BODY_EVIDENCE[key]&&["skeletal","bone","visceral"].includes(key)?BODY_EVIDENCE[key]:BODY_EVIDENCE.bia;
 const specific={water:"Body-water percentage is not a standalone hydration assessment.",waterMass:"Water mass alone is not a hydration diagnosis.",muscleMass:"Scale-estimated muscle mass is not directly measured anatomical or appendicular muscle.",muscleRate:"Scale-estimated muscle percentage is not a validated sarcopenia threshold.",protein:"Estimated body protein percentage is not a dietary protein target or laboratory measurement.",proteinMass:"Estimated protein mass is not a dietary protein requirement.",bmr:"Estimated BMR is not a recommended calorie intake."}[key];
 return specific?{...e,scope:e.scope+" "+specific}:e;
};
export function personalBand(key,row,rows){
 if(!row)return null;
 // Previous 90 calendar days, one latest reading per day, same source and origin.
 const day=row.localTime.slice(0,10),end=Date.parse(day),byDay=new Map();
 for(const r of [...rows].sort((a,b)=>a.localTime.localeCompare(b.localTime))){
  const d=r.localTime.slice(0,10),t=Date.parse(d);
  if(d>=day||end-t>90*86400000||!finite(t)||r.source!==row.source||(r.origin||"")!==(row.origin||"")||!finite(r.values?.[key]))continue;
  byDay.set(d,r.values[key]);
 }
 const values=[...byDay.values()].sort((a,b)=>a-b);
 if(values.length<5)return {kind:"insufficient",n:values.length,evidence:historyEvidence(key)};
 const lo=quantile(values,.1),hi=quantile(values,.9),centre=quantile(values,.5);
 return {kind:"personal",lo,hi,centre,n:values.length,evidence:{...historyEvidence(key),scope:historyEvidence(key).scope+" Previous 90 days, "+values.length+" distinct days, same recorded source; P10–P90 and median. Current day excluded."}};
}
export function chooseBodyReference(key,row,rows,profile,custom){
 const p=cleanReferenceProfile(profile);
 const valid=custom&&finite(Number(custom.lo))&&finite(Number(custom.hi))&&Number(custom.lo)>=0&&Number(custom.hi)>Number(custom.lo);
 if((p.mode==="manufacturer"||p.mode==="custom")&&valid&&(custom.kind||"custom")===p.mode)
  return band(Number(custom.lo),Number(custom.hi),{...custom.evidence,kind:p.mode==="manufacturer"?"Manufacturer reference":"Personal target",organisation:custom.evidence?.organisation||custom.source||"User supplied",scope:"User-entered limits, not independently validated."},p.mode);
 if(p.mode==="evidence"){const r=scientificBand(key,row,p);if(r)return r;}
 return personalBand(key,row,rows);
}
export function bodyReferencePosition(v,r){
 if(!finite(v)||!r)return null;
 if(r.kind==="threshold"){const t=r.threshold;return Math.max(3,Math.min(97,45+45*(v-t)/t))}
 if(!finite(r.lo)||!finite(r.hi))return null;
 if(r.lo===r.hi)return v===r.lo?50:v<r.lo?15:85;
 return Math.max(3,Math.min(97,v<=r.centre?50-25*(r.centre-v)/Math.max(r.centre-r.lo,1e-9):50+25*(v-r.centre)/Math.max(r.hi-r.centre,1e-9)));
}
