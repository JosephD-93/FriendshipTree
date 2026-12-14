import {HEALTH_EVIDENCE} from "./healthReferenceEvidence.js";
import {derivedComposition} from "./bodyComposition.js";
import {bodySessionRows} from "./bodyHealthSources.js";
export const BODY_REFERENCE_PROFILE_KEY="ft_body_reference_profile_v1";
export const BODY_AGE_GROUPS=[["18-19","18–19"],["20-23","20–23"],["24-34","24–34"],["35-39","35–39"],["40-54","40–54"],["55-59","55–59"],["60-74","60–74"],["75-79","75–79"],["80+","80+"],["40-59","40–59 (legacy selection)"],["60-79","60–79 (legacy selection)"]];
// Gallagher et al. (2000), tables 4 and 5. Rounded BMI-equivalent cutoffs, not outcome-derived targets.
const FAT={combined:{men:[[8,20],[11,22],[13,25]],women:[[21,33],[23,34],[24,36]]},japan:{men:[[13,23],[13,24],[14,24]],women:[[25,35],[25,35],[25,36]]}};
const checked="2026-12-14";
const research={kind:"Research reference",organisation:"Gallagher et al. · Columbia, Cambridge and Jikei universities",reference:"AJCN 72:694–701 · Tables 4–5",year:"2000",published:"2000-09",updated:null,checked,url:"https://pubmed.ncbi.nlm.nih.gov/10966886/",scope:"Provisional BMI-equivalent body fat estimates from four-compartment/DXA data. Not direct health-outcome thresholds; consumer BIA estimates may differ. Original study excluded people in physical training programmes. Population categories are study samples, not biological classifications."};
const glim={kind:"Clinical guideline",organisation:"GLIM · international nutrition consensus",reference:"2025 five-year update · Table 2",year:"2019",published:"2025",updated:"2025",checked,url:"https://doi.org/10.1002/jpen.2756",scope:"Example low FFMI threshold (BIA), not an optimal target or diagnostic result. Cutoffs depend on sex, population and device. Malnutrition diagnosis requires additional clinical criteria. Consumer-scale estimates are not validated clinical BIA."};
const schutz={kind:"Research reference",organisation:"University of Lausanne · Schutz, Kyle and Pichard",reference:"International Journal of Obesity 26:953–960 · FMI percentiles",year:"2002",published:"2002-07",updated:null,checked,url:"https://pubmed.ncbi.nlm.nih.gov/12080449/",secondary:"https://nutritionalassessment.nl/new/wp-content/uploads/2025/09/NAP-SOP-SFBIA-versie8.pdf#page=23",secondaryLabel:"NAP reproduced percentile table",scope:"Swiss White reference sample using 50-kHz tetrapolar BIA. P5–P95 and P50 are descriptive population percentiles, not health or optimal targets. Consumer BIA may differ. Use only explicitly selected, applicable study groups."};
const FMI={men:[[2.2,4,7],[2.5,4.8,7.9],[2.8,5.7,9.3]],women:[[3.5,5.5,8.7],[3.4,5.9,9.9],[4.5,8.3,13.5]]};
const fmiAgeIndex=g=>g==="24-34"?0:["35-39","40-54"].includes(g)?1:["55-59","60-74"].includes(g)?2:-1;
export const BIA_EVIDENCE={kind:"Measurement methodology",organisation:"Expert-endorsed body composition methodological guide · AJCN",reference:"Bioimpedance, DXA, CT and ultrasound",year:"2026",published:"2026",updated:null,checked,url:"https://pmc.ncbi.nlm.nih.gov/articles/PMC13197919/",scope:"BIA estimates depend on device, population, prediction equations and hydration. Use consistent measurement conditions. No universal clinical interval is supplied for this scale output."};
const notes={weight:"Body weight alone is not a universal health target.",muscleMass:"Fitdays muscle mass may include water and other lean components; not appendicular skeletal muscle.",muscleRate:"Scale muscle percentage is not a clinical muscle-mass index.",skeletal:"Whole-body skeletal muscle percentage is not appendicular skeletal muscle index. EWGSOP2 cutoffs cannot be substituted.",water:"Total body water percentage varies with body composition and does not independently diagnose hydration.",waterMass:"Estimated water mass is not a hydration target.",protein:"Scale-estimated body protein is not dietary protein intake or a blood protein measurement.",proteinMass:"Scale-estimated protein mass is model-derived, not independently measured.",visceral:"Proprietary visceral fat index is not CT visceral fat area. Use separately measured waist-to-height ratio for central adiposity risk.",subcutaneous:"Scale estimate is not a validated clinical subcutaneous fat reference.",bone:"Estimated bone mass is not DXA bone mineral density.",bmr:"Estimated basal energy use is not a calorie-intake target.",whr:"Scale-estimated WHR is not a measured waist-to-height ratio.",age:"Manufacturer body age is not a clinical age measurement.",ideal:"Manufacturer ideal weight is not an independent health target."};
const methodLinks={bone:{secondary:"https://iscd.org/official-positions-2023/",secondaryLabel:"ISCD adult DXA positions (2023)"},skeletal:{secondary:"https://doi.org/10.1093/ageing/afy169",secondaryLabel:"EWGSOP2 consensus (2019)"},visceral:{secondary:HEALTH_EVIDENCE.waist.url,secondaryLabel:"NICE NG246 waist guidance (2025, updated 2026)"}};
export function metricEvidence(key){return {...BIA_EVIDENCE,...methodLinks[key],scope:(notes[key]?notes[key]+" ":"")+BIA_EVIDENCE.scope};}
const finite=Number.isFinite,positive=v=>finite(v)&&v>0;
export function normalizeBodyProfile(raw={}){
 const h=raw.height===null||raw.height===""?NaN:Number(raw.height);
 return {height:finite(h)&&h>=100&&h<=230?h:null,sex:["men","women"].includes(raw.sex)?raw.sex:"",ageGroup:BODY_AGE_GROUPS.some(([k])=>k===raw.ageGroup)?raw.ageGroup:"",group:["combined","japan"].includes(raw.group)?raw.group:"",swiss:raw.swiss===true,mode:["evidence","personal","manufacturer","custom"].includes(raw.mode)?raw.mode:"evidence"};
}
export function readBodyProfile(storage=localStorage){try{return normalizeBodyProfile(JSON.parse(storage.getItem(BODY_REFERENCE_PROFILE_KEY)||"{}"))}catch{return normalizeBodyProfile()}}
export function compositionRows(rows,profile={}){
 const p=normalizeBodyProfile(profile),h=p.height?p.height/100:null;
 return bodySessionRows(rows).map(row=>{const v=derivedComposition(row);
 // Only derive indexes from mass in the same measurement row. Never pair unrelated records.
 if(h&&positive(v.weight)&&!finite(v.bmi))v.bmi=v.weight/(h*h);
 if(h&&positive(v.lean))v.ffmi=v.lean/(h*h);
 if(h&&finite(v.fatMass)&&v.fatMass>=0)v.fmi=v.fatMass/(h*h);
 return {...row,values:v};
 });
}
const ageIndex=g=>["20-23","24-34","35-39"].includes(g)?0:["40-54","55-59","40-59"].includes(g)?1:["60-74","75-79","60-79"].includes(g)?2:-1;
const band=(lo,hi,evidence,kind="research",upperExclusive=false)=>({type:"band",lo,hi,evidence,kind,upperExclusive});
export function scientificReference(key,row,raw={}){
 const p=normalizeBodyProfile(raw),v=row?.values||{},idx=ageIndex(p.ageGroup),h=p.height?p.height/100:null,adult=!!p.ageGroup;
 if(key==="bmi"&&adult)return band(18.5,25,HEALTH_EVIDENCE.bmi,"clinical",true);
 const fat=idx>=0&&p.sex&&p.group?FAT[p.group][p.sex][idx]:null;
 if(fat&&["fat","fatMass"].includes(key)){
  if(key==="fatMass"&&!positive(v.weight))return null;
  const scale=key==="fatMass"?v.weight/100:1;
  return band(fat[0]*scale,fat[1]*scale,{...research,scope:research.scope+(key==="fatMass"?" Derived by multiplying the percentages by this reading's weight.":"")+" Selected study: "+(p.group==="combined"?"combined White/African American sample, table 4":"Japanese sample, table 5")+". Age group: "+p.ageGroup+"; "+p.sex+"."},"research",true);
 }
 if(adult&&p.sex&&h&&["ffmi","lean"].includes(key)){
  const cutoff=(p.sex==="men"?17:15)*(key==="lean"?h*h:1);
  return {type:"threshold",lo:cutoff,kind:"clinical",evidence:{...glim,scope:glim.scope+(key==="lean"?" Equivalent mass threshold calculated from confirmed height.":"")}};
 }
 if(key==="fmi"&&p.swiss&&p.sex&&fmiAgeIndex(p.ageGroup)>=0&&h){const i=fmiAgeIndex(p.ageGroup),[lo,median,hi]=FMI[p.sex][i];return {...band(lo,hi,{...schutz,scope:schutz.scope+" Published age band: "+["18–34","35–54","55–74"][i]+"; selected "+p.ageGroup+"."}),median,kind:"population"};}
 return null;
}
const quantile=(xs,q)=>{const pos=(xs.length-1)*q,i=Math.floor(pos);return xs[i]+(xs[Math.min(i+1,xs.length-1)]-xs[i])*(pos-i);};
export function historicalReference(rows,key,current){
 if(!current)return null;
 const day=current.localTime.slice(0,10),end=Date.parse(day);
 if(!finite(end))return null;
 const daily=new Map();
 for(const r of [...rows].sort((a,b)=>a.localTime.localeCompare(b.localTime))){
  const date=r.localTime.slice(0,10),delta=end-Date.parse(date);
  if(r.source!==current.source||(r.origin||"")!==(current.origin||"")||!finite(r.values?.[key])||!(delta>0&&delta<=90*86400000))continue;
  daily.set(date,r.values[key]);
 }
 const xs=[...daily.values()].sort((a,b)=>a-b),n=xs.length;if(n<5)return null;
 const lo=quantile(xs,.25),hi=quantile(xs,.75),median=quantile(xs,.5);
 const evidence={...metricEvidence(key),kind:"Personal reference",organisation:"FriendshipTree · your recorded history",reference:"Previous 90 days · same source · "+n+" daily readings",year:null,published:null,updated:null,checked:null,scope:"Median and middle 50% of earlier daily readings; excludes the current day. Not a healthy range. "+metricEvidence(key).scope};
 return lo<hi?{type:"band",lo,hi,median,n,kind:"personal",evidence}:{type:"median",median,n,kind:"personal",evidence};
}
export function chooseBodyReference(rows,key,row,profile,custom){
 const p=normalizeBodyProfile(profile),personal=()=>historicalReference(rows,key,row);
 const supplied=custom&&finite(Number(custom.lo))&&finite(Number(custom.hi))&&Number(custom.hi)>Number(custom.lo)&&custom.lo!==""&&custom.hi!==""?band(Number(custom.lo),Number(custom.hi),{...custom.evidence,kind:custom.kind==="manufacturer"?"Manufacturer reference":"Personal target",organisation:custom.evidence?.organisation||custom.source||"User supplied",scope:"Entered by user from a report or personal target. Not independently verified."},custom.kind==="manufacturer"?"manufacturer":"custom"):null;
 if(p.mode==="personal")return personal();
 if(p.mode==="manufacturer"||p.mode==="custom")return supplied?.kind===p.mode?supplied:personal();
 return scientificReference(key,row,p)||personal();
}
export function referenceStatus(value,ref){
 if(!ref)return "";
 if(ref.type==="threshold")return value<ref.lo?"Below example low-mass threshold":"At or above low-mass threshold";
 if(ref.kind==="population")return value<ref.lo?"Below P5":value>ref.hi?"Above P95":"Within population P5–P95";
 if(ref.type==="median")return value===ref.median?"At comparison median":value<ref.median?"Below comparison median":"Above comparison median";
 return value<ref.lo?"Below comparison band":value>ref.hi||ref.upperExclusive&&value===ref.hi?"Above comparison band":"Within comparison band";
}
export function bodyReferenceGeometry(value,ref){
 if(ref.type==="threshold"){const min=0,max=Math.max(ref.lo*1.75,value*1.05);return {pos:100*value/max,line:100*ref.lo/max};}
 if(ref.type==="median"){const d=Math.max(Math.abs(ref.median)*.25,Math.abs(value-ref.median)*1.1,.1);return {pos:50+50*(value-ref.median)/d,line:50};}
 const width=ref.hi-ref.lo,clamp=v=>Math.max(2,Math.min(98,v));return {pos:clamp(25+50*(value-ref.lo)/width),line:ref.median==null?50:clamp(25+50*(ref.median-ref.lo)/width)};
}
