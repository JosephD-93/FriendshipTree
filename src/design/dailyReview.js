import {readReflections,saveReflection} from "./reflectionEngine.js";
export const DAILY_REVIEW_EVENT="ft:daily-review-saved";
export const DAILY_REVIEW_FIELDS={morning:[["matters","What matters today?"],["obstacle","What might get in the way?"],["response","If that happens, then I will…"]],evening:[["appreciate","Appreciate"],["feel","Feel"],["reflect","Reflect"],["understand","Understand"],["align","Align"],["grow","Grow"]]};
export function localReviewDay(now=new Date()){const p=n=>String(n).padStart(2,"0");return now.getFullYear()+"-"+p(now.getMonth()+1)+"-"+p(now.getDate());}
export function dailyReviews(rows,day){return (Array.isArray(rows)?rows:[]).filter(r=>r?.kind==="daily-review"&&r.day===day&&Object.hasOwn(DAILY_REVIEW_FIELDS,r.period)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));}
export function saveDailyReview(storage,{day,period,answers},now=new Date()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Object.hasOwn(DAILY_REVIEW_FIELDS,period))throw Error("Invalid daily review");
 const allowed=DAILY_REVIEW_FIELDS[period].map(([key])=>key),clean=Object.fromEntries(allowed.map(key=>[key,String(answers?.[key]||"").trim().slice(0,1000)]).filter(([,value])=>value));
 if(!Object.keys(clean).length)throw Error("Write at least one thought");
 const existing=dailyReviews(readReflections(storage),day).find(r=>r.period===period);
 const result=saveReflection(storage,{kind:"daily-review",day,period,answers:clean,createdAt:now.toISOString(),supersedes:existing?.id||null});
 if(typeof window!=="undefined"&&typeof window.dispatchEvent==="function")window.dispatchEvent(new Event(DAILY_REVIEW_EVENT));
 return result;
}

// A read-only projection of the latest morning entry; the timeline does not create another record.
export function morningIntention(rows,day){
 const entry=dailyReviews(rows,day).find(row=>row.period==="morning");
 if(!entry||entry.private===true||entry.isPrivate===true||["hidden","alias","camouflaged","private"].includes(entry.visibility))return null;
 const fields=DAILY_REVIEW_FIELDS.morning.flatMap(([key,label])=>typeof entry.answers?.[key]==="string"&&entry.answers[key].trim()?[{key,label,value:entry.answers[key].trim()}]:[]);
 return fields.length?{id:entry.id,fields,preview:fields.find(f=>f.key==="matters")?.value||"Intention recorded"}:null;
}
