// S-AnthropoAge: verified re-expression of the authors' fitted model.
 // Upstream: https://github.com/oyaxbell/AnthropoAgeR/tree/98116535786b19b0d493b040cf586ff816100ba1
 // Export: https://github.com/JosephD-93/FriendshipTree/actions/runs/49178503989
 // Every sex/group combination matched independent synthetic holdout cases to < 5e-13 years.
 // These are model input categories, not a claim that race is a biological classification.
import {number,ageOn,phenoAge,huntVo2,activityIndex,fitnessAge} from "./healthAgeModel.js";
export const ANTHRO_GROUPS=["White","Black","Mexican-American","Other"];
const C={
 men:{age:.93892098404605584,linear:-388.02186806272039,square:55.11260701487403,waist:125.27706637911047,intercepts:{White:577.98556662582223,Black:578.83767811299685,"Mexican-American":577.90968153210997,Other:574.34933384858971}},
 women:{age:.95126062472910278,linear:-189.7864049904575,square:26.545714627769975,waist:99.13385652852385,intercepts:{White:255.95938309377675,Black:256.2722667590582,"Mexican-American":255.32481457492139,Other:253.95449655961673}}
};
const valid=(v,lo,hi)=>Number.isFinite(number(v))&&number(v)>=lo&&number(v)<=hi;
export function anthropoAge({age,sex,group,height,weight,waist}={}){
 if(!["men","women"].includes(sex)||!ANTHRO_GROUPS.includes(group)||!valid(age,20,84)||!valid(height,100,230)||!valid(weight,20,350)||!valid(waist,40,200))return null;
 const bmi=number(weight)/(number(height)/100)**2,whr=number(waist)/number(height);
 // Conservative calculation limits, within the range covered by the model export.
 if(!valid(bmi,18.5,39)||!valid(whr,.4,.67))return null;
 const c=C[sex],l=Math.log(bmi),v=c.intercepts[group]+c.age*number(age)+c.linear*l+c.square*l*l+c.waist*Math.cbrt(whr);
 return Number.isFinite(v)?v:null;
}
export function ageModels(data={},rows=[]){
 const result={anthro:[],hunt:[],pheno:[],fitdays:[]};
 const add=(key,date,actual,value,source,bound="",id="",extra={})=>{
  if(actual===null||!Number.isFinite(actual)||!Number.isFinite(value))return;
  result[key].push({date,actual,value,delta:bound?null:value-actual,source,bound,id,...extra});
 };
 for(const r of data.assessments||[]){
  const age=ageOn(data.dob,r.date),sex=r.modelSex||data.sex,group=r.anthroGroup;
  const anthro=anthropoAge({...r,age,sex,group}),manual=number(r.anthro);
  if(anthro!==null)add("anthro",r.date,age,anthro,"S-AnthropoAge · local model","",r.id,{assessment:r});
  else if(Number.isFinite(manual)&&manual>0)add("anthro",r.date,age,manual,"Manually recorded S-AnthropoAge","",r.id,{assessment:r});
  const vo2=huntVo2({age,sex,waist:r.waist,rhr:r.rhr,pa:activityIndex(r.frequency,r.intensity,r.duration)}),fitness=fitnessAge(vo2,sex);
  if(fitness)add("hunt",r.date,age,fitness.age,"HUNT estimated VO₂peak",fitness.bound,r.id,{assessment:r,vo2});
 }
 for(const r of data.blood||[]){const age=ageOn(data.dob,r.date);add("pheno",r.date,age,phenoAge(age,r.values),"Blood-based PhenoAge","",r.id,{blood:r});}
 const scaleDays=new Map();
 for(const r of [...rows].sort((a,b)=>String(a.localTime).localeCompare(String(b.localTime))||String(a.id).localeCompare(String(b.id)))){
  const date=r.localTime?.slice(0,10);
  if(r.source==="Fitdays export"&&Number.isFinite(r.values?.age)&&ageOn(data.dob,date)!==null)scaleDays.set(date,r);
 }
 for(const [date,r] of scaleDays)add("fitdays",date,ageOn(data.dob,date),r.values.age,"Fitdays export","",r.id);
 for(const list of Object.values(result))list.sort((a,b)=>a.date.localeCompare(b.date));
 return result;
}
export function historyComparison(list=[]){
 const comparable=list.filter(x=>Number.isFinite(x.delta));
 const first=comparable[0],last=comparable.at(-1);
 return first&&last&&first.date!==last.date?{first,last,change:last.delta-first.delta}:null;
}
