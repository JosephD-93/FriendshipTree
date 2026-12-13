import {anthropoAge} from "./anthropoAge.js";
import {ageOn,number,activityIndex,huntVo2,fitnessAge,phenoAge} from "./healthAgeModel.js";
const names={anthro:"AnthropoAge",hunt:"HUNT fitness age",pheno:"PhenoAge",fitdays:"Fitdays body age"};
export const AGE_MODELS=Object.entries(names);
export function assessmentAges(record,profile){
 const actual=ageOn(profile.dob,record.date),sex=record.sex||profile.sex,group=record.group??profile.group;
 const anthro=anthropoAge({age:actual,sex,group,height:record.height,weight:record.weight,waist:record.waist});
 const manual=number(record.anthro);
 const vo2=huntVo2({age:actual,sex,waist:record.waist,rhr:record.rhr,pa:activityIndex(record.frequency,record.intensity,record.duration)});
 const fitness=fitnessAge(vo2,sex);
 return {actual,anthro:anthro??(Number.isFinite(manual)&&manual>0?manual:null),anthroSource:anthro!==null?"Verified offline S-AnthropoAge":Number.isFinite(manual)&&manual>0?"Manually recorded result":"Missing or outside verified inputs",fitness,vo2};
}
export function ageHistory(profile,rows=[]){
 const out=[];
 const append=(model,date,value,actual,bound="",source="",id="")=>{if(Number.isFinite(value)&&Number.isFinite(actual))out.push({model,date,value,actual,delta:value-actual,bound,source,id});};
 for(const r of profile.assessments||[]){const x=assessmentAges(r,profile);append("anthro",r.date,x.anthro,x.actual,"",x.anthroSource,r.id);append("hunt",r.date,x.fitness?.age,x.actual,x.fitness?.bound||"","HUNT reference interpolation",r.id);}
 for(const r of profile.blood||[]){const actual=ageOn(profile.dob,r.date);append("pheno",r.date,phenoAge(actual,r.values),actual,"","Blood draw",r.id);}
 for(const r of [...rows].sort((a,b)=>String(a.localTime).localeCompare(String(b.localTime)))){const date=r.localTime?.slice(0,10);if(r.source==="Fitdays export"&&date)append("fitdays",date,r.values?.age,ageOn(profile.dob,date),"","Fitdays export",r.localTime+":"+r.id);}
 // Only latest scale reading for each day; separate assessments and blood draws preserved.
 const sorted=out.sort((a,b)=>a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
 const daily=new Map();for(const r of sorted)if(r.model==="fitdays")daily.set(r.date,r);
 return sorted.filter(r=>r.model!=="fitdays"||daily.get(r.date)===r);
}
export function rangeSettings(value,lo,hi,source){
 const a=number(lo),b=number(hi);
 if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||!String(source||"").trim())return null;
 return {lo:a,hi:b,source:String(source).trim().slice(0,120)};
}
