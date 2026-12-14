import {BLOOD_FIELDS,EXTRA_FIELDS,number,ageOn,activityIndex} from "./healthAgeModel.js";
import {waistReference} from "./healthAgeInsights.js";
const finite=Number.isFinite;
const sorted=xs=>[...xs].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
const hasValue=(v)=>finite(number(v))&&number(v)>0;
const fields=[...BLOOD_FIELDS,...EXTRA_FIELDS];
// Summary describes evidence, not diagnoses, treatment priorities or model-derived health goals.
export function healthReview(profile={},histories={}){
 const a=sorted(profile.assessments||[]).at(-1),b=sorted(profile.blood||[]).at(-1);
 const missing=[],review=[],within=[],info=[];
 if(!a)missing.push({label:"Body assessment",detail:"Record height, weight, waist, resting pulse and exercise questionnaire."});
 else{
  for(const [k,label] of [["height","Height"],["weight","Weight"],["waist","Waist circumference"],["rhr","Resting pulse"]])if(!hasValue(a[k]))missing.push({label,detail:"Missing from "+a.date});
  if(activityIndex(a.frequency,a.intensity,a.duration)===null)missing.push({label:"Exercise questionnaire",detail:"Complete it for HUNT on "+a.date});
  const w=waistReference({...a,age:ageOn(profile.dob,a.date)});
  if(w?.eligible){const item={label:"Waist-to-height ratio",detail:w.ratio.toFixed(3)+" · "+a.date+" · "+w.status};(w.ratio>=.4&&w.ratio<.5?within:review).push(item);}
  if(!histories.anthro?.some(x=>x.date===a.date&&String(x.source||"").startsWith("S-AnthropoAge")))info.push({label:"Offline AnthropoAge",detail:"Latest assessment lacks supported inputs or a selected research category. An older or manual estimate may still be shown."});
 }
 if(!profile.dob||ageOn(profile.dob,a?.date||b?.date||new Date().toISOString().slice(0,10))===null)missing.push({label:"Birth date",detail:"Required for dated age comparisons."});
 if(!b)missing.push({label:"Blood test history",detail:"Import or enter a dated blood report when available."});
 else{
  const gaps=BLOOD_FIELDS.filter(([k])=>!hasValue(b.values?.[k])||k==="lymph"&&number(b.values[k])>100).map(([,label])=>label);
  if(gaps.length)missing.push({label:"Latest blood draw · "+b.date,detail:"Missing quantified PhenoAge inputs: "+gaps.join(", ")+". Do not combine different draws or obtain tests solely for a score."});
  for(const [k,label,unit] of fields){
   const v=number(b.values?.[k]),lo=number(b.ranges?.[k]?.lo),hi=number(b.ranges?.[k]?.hi);
   if(!finite(v)||v<0)continue;
   if(!finite(lo)||!finite(hi)||lo<0||hi<=lo){info.push({label,detail:"No valid laboratory interval recorded · "+b.date});continue;}
   const item={label,detail:v+" "+unit+" · reference "+lo+"–"+hi+" · "+b.date};
   (v<lo||v>hi?review:within).push(item);
  }
 }
 const latest=Object.entries(histories).map(([model,list])=>({model,date:list.at(-1)?.date||null})); 
 return {missing,review,within,info,latest};
}
