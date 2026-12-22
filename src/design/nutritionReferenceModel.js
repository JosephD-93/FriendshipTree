// Adult dietary intake references, not blood ranges or diagnoses.
// PHE Government Dietary Recommendations (2016), tables 4/6, OGL v3.
const GOV="https://assets.publishing.service.gov.uk/media/5a749fece5274a44083b82d8/government_dietary_recommendations.pdf";
const NHS="https://www.nhs.uk/conditions/vitamins-and-minerals/";
const EFSA="https://www.efsa.europa.eu/en/press/news/120209";
const BDA="https://www.bda.uk.com/resource/sport-exercise-nutrition.html";
const num=(v,lo,hi)=>v!==null&&v!==""&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=lo&&Number(v)<=hi?Number(v):null;
export const TARGET_PROFILE_KEY="ft_nutrition_reference_profile_local_v1";
export function normalizeNutritionProfile(raw={}){
 return {age:num(raw.age,19,120),sex:["men","women"].includes(raw.sex)?raw.sex:"",mass:num(raw.mass,25,300),height:num(raw.height,100,230),training:raw.training==="training"?"training":"general",diet:raw.diet==="vegan"?"vegan":"unspecified",pal:[1.4,1.6,1.8,2].includes(Number(raw.pal))?Number(raw.pal):null,exclude:raw.exclude===true};
}
export function resolveNutritionProfile(raw={},body={},rows=[],day="9999-12-31"){
 const p=normalizeNutritionProfile(raw),parts=String(body.ageGroup||"").match(/^(\d+)(?:-(\d+)|\+)$/);
 const minAge=p.age??(parts?Number(parts[1]):null),maxAge=p.age??(parts?(parts[2]?Number(parts[2]):120):null);
 const latest=rows.filter(r=>r.localTime?.slice(0,10)<=day&&num(r.values?.weight,25,300)!==null).sort((a,b)=>b.localTime.localeCompare(a.localTime))[0];
 const mass=p.mass??latest?.values.weight??null;
 return {...p,sex:p.sex||body.sex||"",height:p.height??num(body.height,100,230),mass,minAge,maxAge,massSource:p.mass!==null?"Manual nutrition setting":latest?"Body measurement · "+latest.localTime.slice(0,10):"Not recorded",ageSource:p.age!==null?"Manual age":body.ageGroup?"Body reference age group · "+body.ageGroup:"Not recorded"};
}
const target=(low,source,url,note="",extra={})=>({low,source,url,note,...extra});
const govt=(low,note="")=>target(low,"UK Government DRV (2016)",GOV,note);
export function nutrientReferences(p={},manual={}){
 const out={},adult=p.minAge>=19&&!p.exclude,men=p.sex==="men",women=p.sex==="women",sex=men||women;
 if(adult){
  Object.assign(out,{fiber:target(30,"NHS / SACN","https://www.nhs.uk/live-well/eat-well/digestive-health/how-to-get-more-fibre-into-your-diet/","Adult fibre goal; no universal upper limit."),calcium:govt(700),potassium:govt(3500),copper:govt(1.2),phosphorus:govt(550),b12:govt(1.5,p.diet==="vegan"?"Vegan diets need a reliable fortified or supplemental B12 source. Intake does not establish B12 status.":"Intake does not establish B12 status."),folate:govt(200),vitaminC:govt(40),vitaminD:target(10,"NHS / UK Government",NHS+"vitamin-d/","Dietary intake cannot measure vitamin D from sunlight. Upper limit includes supplements.",{limit:100,limitKind:"upper intake limit"}),sodium:{limit:2400,limitKind:"recommended maximum",source:"NHS salt guidance",url:"https://www.nhs.uk/live-well/eat-well/food-types/salt-in-your-diet/",note:"6 g salt ≈ 2,400 mg sodium; lower is not a goal of zero."}});
  if(sex){
   Object.assign(out,{magnesium:govt(men?300:270),zinc:govt(men?9.5:7),selenium:govt(men?75:60),b2:govt(men?1.3:1.1),b6:govt(men?1.4:1.2),vitaminE:target(men?4:3,"NHS",NHS+"vitamin-e/")});
   if(men||p.maxAge<50||p.minAge>50)out.iron=govt(men||p.minAge>50?8.7:14.8,"Reference depends on age and sex; menstrual losses and individual needs can differ.");
   const thiamin=a=>men?(a<65?1:.9):(a<75?.8:.7);
   if(thiamin(p.minAge)===thiamin(p.maxAge))out.b1=govt(thiamin(p.minAge));
  }
  if(num(p.mass,25,300)!==null){
   const kg=p.mass,train=p.training==="training";
   out.protein=target(kg*(train?1.4:.83),train?"British Dietetic Association":"EFSA population reference intake",train?BDA:EFSA,kg+" kg × "+(train?"1.4–2.0":"0.83")+" g/kg/day. "+(train?"Training band, not a safety ceiling.":"Population reference, not a diagnostic threshold."),train?{high:kg*2}:{});
   out.vitaminK=target(kg,"NHS",NHS+"vitamin-k/",kg+" kg × 1 µg/kg/day.");
  }
  if(sex&&p.age>=19&&p.age<=78&&p.mass&&p.height&&p.pal){
   const ree=10*p.mass+6.25*p.height-5*p.age+(men?5:-161),energy=ree*p.pal;
   if(energy>0){out.kcal={point:energy,source:"Mifflin–St Jeor (1990) × selected activity factor",url:"https://pubmed.ncbi.nlm.nih.gov/2305711/",note:"Estimated maintenance, not a prescribed calorie range. REE "+Math.round(ree)+" kcal × "+p.pal+". Actual requirements vary."};}
  }
 }
 // Manual target never cancels a published safety/recommended maximum.
 for(const [id,v] of Object.entries(manual||{}))if(num(v,0.000001,10000000)!==null){
  const previous=out[id];out[id]={point:v,source:"Personal target",url:null,note:"User-set goal, not a medical recommendation.",...(previous?{reference:previous,limit:previous.limit,limitKind:previous.limitKind}: {})};
 }
 return out;
}
const valid=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function rangeStatus(n,ref,{average=false}={}){
 if(!ref||!valid(n?.value))return "unknown";
 const v=n.value;
 if(valid(ref.limit)&&v>ref.limit)return n.estimated?"possible-above":"above";
 if(n.partial)return "partial";
 if(ref.point!==undefined)return "neutral";
 if(valid(ref.low)&&v<ref.low)return "below";
 if(valid(ref.high)&&v>ref.high)return "neutral";
 return "met";
}
export function rangeGeometry(n,ref){
 const values=[ref?.low,ref?.high,ref?.limit,ref?.point].filter(valid),value=valid(n?.value)?n.value:null;
 const max=Math.max(1,...values)*1.25;
 const end=Math.max(max,value===null?0:value*1.07),pct=v=>Math.max(0,Math.min(100,100*v/end));
 return {end,marker:value===null?null:pct(value),low:valid(ref?.low)?pct(ref.low):null,high:valid(ref?.high)?pct(ref.high):null,limit:valid(ref?.limit)?pct(ref.limit):null,point:valid(ref?.point)?pct(ref.point):null};
}
// Seven calendar days ending on selected day. Missing days are never zero.
// An average of observed days only is always labelled with coverage.
export function averageNutrientDays(days,fields){
 const result={};
 for(const [id,label,unit] of fields){
  const samples=days.map(d=>d[id]).filter(n=>valid(n?.value));
  const known=samples.length,partial=known<days.length||samples.some(n=>n.partial);
  result[id]={id,label,unit,value:known?samples.reduce((a,n)=>a+n.value,0)/known:null,partial,estimated:samples.some(n=>n.estimated),daysKnown:known,daysTotal:days.length,daysOverLimit:null};
 }
 return result;
}
export function previousDays(day,count=7){
 const d=new Date(day+"T12:00:00Z");if(!Number.isFinite(+d))return [];
 return Array.from({length:count},(_,i)=>new Date(+d-(count-1-i)*86400000).toISOString().slice(0,10));
}
