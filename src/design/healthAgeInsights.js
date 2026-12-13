import {anthropoAge} from "./anthropoAgeModel.js";
import {number,huntVo2,fitnessAge,activityIndex} from "./healthAgeModel.js";
const finite=Number.isFinite;
// A scenario changes one input only; no recommendation or biological-age target.
export function anthroScenario(record,actual,sex,field,next){
 if(!["weight","waist"].includes(field)||!record)return null;
 const base={...record,age:actual,sex,group:record.anthroGroup},before=anthropoAge(base),after=anthropoAge({...base,[field]:next});
 return finite(before)&&finite(after)?{before,after,delta:after-before}:null;
}
export function huntScenario(record,actual,sex,changes={}){
 if(!record||Object.keys(changes).some(k=>!["waist","rhr","frequency","intensity","duration"].includes(k)))return null;
 const evaluate=r=>huntVo2({age:actual,sex,waist:r.waist,rhr:r.rhr,pa:activityIndex(r.frequency,r.intensity,r.duration)});
 const before=evaluate(record),after=evaluate({...record,...changes});
 if(!finite(before)||!finite(after))return null;
 const a=fitnessAge(before,sex),b=fitnessAge(after,sex);
 return {before,after,vo2Delta:after-before,ageBefore:a,ageAfter:b,ageDelta:a&&b&&!a.bound&&!b.bound?b.age-a.age:null};
}
export function waistReference({age,height,weight,waist}={}){
 const [a,h,w,c]=[age,height,weight,waist].map(number);
 if(![a,h,w,c].every(finite)||a<18||h<=0||w<=0||c<=0)return null;
 const bmi=w/(h/100)**2,ratio=c/h;
 if(bmi>=35)return {ratio,bmi,eligible:false,status:"Outside NICE waist-ratio classification scope"};
 return {ratio,bmi,eligible:true,status:ratio<.4?"Below published reference band; not a target to reduce":ratio<.5?"Within healthy central adiposity band":ratio<.6?"Increased central adiposity":"High central adiposity",threshold:h*.5};
}
const signature=(model,r)=>model==="anthro"?JSON.stringify([r.source,r.assessment?.modelSex,r.assessment?.anthroGroup]):model==="hunt"?JSON.stringify([r.source,r.assessment?.modelSex]):r.source;
export function comparableChange(model,points=[]){
 const list=points.filter(p=>finite(p.delta)&&!p.bound&&finite(Date.parse(p.date))).sort((a,b)=>a.date.localeCompare(b.date));
 if(list.length<2)return null;
 const last=list.at(-1),sig=signature(model,last);
 // Unknown legacy research categories cannot establish comparable model inputs.
 if((model==="anthro"&&(!last.assessment?.modelSex||!last.assessment?.anthroGroup))||(model==="hunt"&&!last.assessment?.modelSex))return null;
 const first=list.find(p=>p.date<last.date&&signature(model,p)===sig);
 if(!first)return null;
 const days=(Date.parse(last.date)-Date.parse(first.date))/86400000,delta=last.delta-first.delta;
 // Annualized observed model-offset change, not an ageing rate. Suppress short periods.
 return {first,last,days,delta,annualized:days>=365?delta*365.2425/days:null};
}
