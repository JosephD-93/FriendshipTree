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

const publicRecord=r=>r&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
export function morningSuggestions({rows=[],day,events=[],tasks=[]}={}){
 const out=[],push=(id,text,reason,field="matters")=>{if(text&&out.length<4)out.push({id,text,reason,field})};
 const earlier=rows.filter(r=>publicRecord(r)&&r.kind==="daily-review"&&r.day<day).sort((a,b)=>String(b.day).localeCompare(String(a.day))||String(b.createdAt).localeCompare(String(a.createdAt)));
 const review=earlier.find(r=>r.period==="evening"&&r.answers?.grow?.trim());
 if(review)push("reflection",review.answers.grow.trim().slice(0,300),"From your previous evening review");
 const due=tasks.filter(t=>publicRecord(t)&&!t.done&&!t.scrapped&&!t.locationDetected&&!t.activityEvidence?.some(e=>e.source==="visit")&&typeof t.text==="string"&&t.text.trim()&&(t.scheduledDay===day||t.preferred===day||t.deadline===day||t.category==="now"&&t.assignedDay<=day)).sort((a,b)=>Number(b.deadline===day)-Number(a.deadline===day))[0];
 if(due)push("task","Make time for "+due.text.trim().slice(0,200),"Planned or due task");
 const timed=events.filter(e=>publicRecord(e)&&!e.plannerStatus&&typeof e.title==="string"&&e.title.trim()&&/^\d\d:\d\d$/.test(e.startTime||"")&&!e.schoolDay);
 if(timed.length>=3)push("busy","Keep a short break between commitments.","Several timed events on your calendar","response");
 const prior=earlier.find(r=>r.period==="morning"&&r.answers?.response?.trim());
 if(prior)push("response",prior.answers.response.trim().slice(0,300),"Previous if–then plan","response");
 if(!out.length)push("starter","Choose one meaningful thing to make time for today.","A starting point");
 return out;
}
