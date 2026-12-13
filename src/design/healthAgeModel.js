// Research estimators, not diagnostic tools or lifespan predictions.
// Levine et al 2018; original NHANES coefficients as reproduced by BioAge
// https://github.com/dayoonkwon/BioAge/blob/master/R/phenoage_calc.R
// Nes et al 2011 https://pubmed.ncbi.nlm.nih.gov/21502897/
// HUNT reference means: https://doi.org/10.1371/journal.pone.0113884
export const BLOOD_FIELDS=[
 ["albumin","Albumin","g/L"],["creatinine","Creatinine","µmol/L"],["glucose","Fasting glucose","mmol/L"],["crp","CRP (quantified)","mg/L"],["lymph","Lymphocytes","%"],["mcv","MCV","fL"],["rdw","RDW-CV","%"],["alp","ALP","U/L"],["wbc","White blood cells","×10⁹/L"]
];
export const EXTRA_FIELDS=[["b12","Vitamin B12","ng/L"],["vitd","25-OH vitamin D","nmol/L"],["ferritin","Ferritin","µg/L"],["hba1c","HbA1c","mmol/mol"],["totalChol","Total cholesterol","mmol/L"],["hdl","HDL","mmol/L"],["ldl","LDL","mmol/L"],["triglycerides","Triglycerides","mmol/L"],["tsh","TSH","mIU/L"]];
export const number=v=>typeof v==="number"?v:typeof v==="string"&&v.trim()!==""?Number(v):NaN;
const valid=(v,min,max=Infinity)=>Number.isFinite(number(v))&&number(v)>=min&&number(v)<=max;
export function ageOn(dob,date){if(!/^\d{4}-\d{2}-\d{2}$/.test(dob||"")||!/^\d{4}-\d{2}-\d{2}$/.test(date||""))return null;const a=new Date(dob+"T00:00:00Z"),b=new Date(date+"T00:00:00Z");if(!Number.isFinite(+a)||!Number.isFinite(+b)||a.toISOString().slice(0,10)!==dob||b.toISOString().slice(0,10)!==date||b<a)return null;const n=b.getUTCFullYear()-a.getUTCFullYear()-(date.slice(5)<dob.slice(5)?1:0);return n;}
const coeff={albumin:-.03359355,creatinine:.009506491,glucose:.1953192,crp:.09536762,lymph:-.01199984,mcv:.02676401,rdw:.3306156,alp:.001868778,wbc:.05542406};
export function phenoAge(age,values={}){if(!valid(age,20,84)||BLOOD_FIELDS.some(([k])=>!valid(values[k],Number.MIN_VALUE,k==="lymph"?100:Infinity)))return null;
 let xb=-19.90667+.08035356*number(age);for(const [k] of BLOOD_FIELDS)xb+=coeff[k]*(k==="crp"?Math.log(number(values[k])/10):number(values[k]));
 // Algebraically equivalent to log(-.0055305 * log(1-M)), stable at extremes.
 const result=141.50225+(Math.log(.0055305*1.51714/.007692696)+xb)/.090165;
 return Number.isFinite(result)?result:null;
}
export function phenoSensitivity(key,from,to){if(!Object.hasOwn(coeff,key)||!valid(from,Number.MIN_VALUE)||!valid(to,Number.MIN_VALUE))return null;return coeff[key]*(key==="crp"?Math.log(number(to)/number(from)):number(to)-number(from))/.090165;}
export function activityIndex(frequency,intensity,duration){if(![0,.5,1,2.5,5].includes(number(frequency)))return null;if(number(frequency)<1)return number(frequency);if(![1,2,3].includes(number(intensity))||![.1,.38,.75,1].includes(number(duration)))return null;return number(frequency)*number(intensity)*number(duration);}
export function huntVo2({age,sex,waist,rhr,pa}){if(!valid(age,20,90)||!["men","women"].includes(sex)||!valid(waist,40,200)||!valid(rhr,30,150)||!valid(pa,0,15))return null;const [a,b,c,d,e]=sex==="men"?[100.27,.296,.369,.155,.226]:[74.74,.247,.259,.114,.198];const v=a-b*number(age)-c*number(waist)-d*number(rhr)+e*number(pa);return v>0?v:null;}
const norms={men:[54,48.6,46.6,41.9,38.4,34.2],women:[42.8,39.6,37.8,33.7,30.5,26.8]};
export function fitnessAge(vo2,sex){const n=norms[sex];if(!n||!valid(vo2,Number.MIN_VALUE))return null;const v=number(vo2);if(v>=n[0])return {age:25,bound:"≤"};if(v<=n[5])return {age:75,bound:"≥"};for(let i=0;i<5;i++)if(v>=n[i+1])return {age:25+10*i+10*(n[i]-v)/(n[i]-n[i+1]),bound:""};return null;}
export function referencePosition(value,lo,hi){if(!valid(value,0)||!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo)return null;return Math.max(0,Math.min(100,25+50*(number(value)-lo)/(hi-lo)));}

// Explain contributions relative to the user's own laboratory interval, not an invented optimum.
// Rankings describe model sensitivity only, never clinical urgency or a treatment target.
export function phenoRangeInfluences(values={},ranges={}){
 return BLOOD_FIELDS.flatMap(([key,label,unit])=>{
  const v=number(values[key]),lo=number(ranges[key]?.lo),hi=number(ranges[key]?.hi);
  if(!Number.isFinite(v)||!Number.isFinite(lo)||!Number.isFinite(hi)||lo<0||hi<=lo||v>=lo&&v<=hi)return [];
  const boundary=v<lo?lo:hi,delta=phenoSensitivity(key,v,boundary);
  return Number.isFinite(delta)?[{key,label,unit,value:v,lo,hi,boundary,delta}]:[];
 }).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
}
