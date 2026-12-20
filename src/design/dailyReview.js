import {readReflections,saveReflection} from "./reflectionEngine.js";
export const DAILY_REVIEW_EVENT="ft:daily-review-saved";
export const DAILY_REVIEW_FIELDS={morning:[["matters","What matters today?"],["obstacle","What might get in the way?"],["response","If that happens, then I will…"]],evening:[["appreciate","Appreciate"],["feel","Feel"],["reflect","Reflect"],["understand","Understand"],["align","Align"],["grow","Grow"]]};
export function localReviewDay(now=new Date()){const p=n=>String(n).padStart(2,"0");return now.getFullYear()+"-"+p(now.getMonth()+1)+"-"+p(now.getDate());}
export function dailyReviews(rows,day){return (Array.isArray(rows)?rows:[]).filter(r=>r?.kind==="daily-review"&&r.day===day&&Object.hasOwn(DAILY_REVIEW_FIELDS,r.period)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));}
export function saveDailyReview(storage,{day,period,answers,contextLinks=[]},now=new Date()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Object.hasOwn(DAILY_REVIEW_FIELDS,period))throw Error("Invalid daily review");
 const allowed=DAILY_REVIEW_FIELDS[period].map(([key])=>key),clean=Object.fromEntries(allowed.map(key=>[key,String(answers?.[key]||"").trim().slice(0,1000)]).filter(([,value])=>value));
 if(!Object.keys(clean).length)throw Error("Write at least one thought");
 const existing=dailyReviews(readReflections(storage),day).find(r=>r.period===period);
 const links=Array.isArray(contextLinks)?contextLinks.filter(r=>r&&["goal","value"].includes(r.kind)&&typeof r.id==="string"&&r.id.length>0&&r.id.length<=200).filter((r,i,a)=>a.findIndex(q=>q.kind===r.kind&&q.id===r.id)===i).slice(0,50).map(({kind,id})=>({kind,id})):[];
 const result=saveReflection(storage,{kind:"daily-review",day,period,answers:clean,...(links.length?{contextLinks:links}:{}),createdAt:now.toISOString(),supersedes:existing?.id||null});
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

// Suggest intentions, never silently schedule or complete work. Keep private items out.
export function morningSuggestions({day,today=localReviewDay(),tasks=[],goals=[],values=[],events=[],rows=[],limit=3}={}){
 if(!day||day<today)return [];
 const publicItem=r=>r&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&(!r.visibility||["public","visible","normal"].includes(r.visibility))&&!r.scrapped;
 const active=tasks.filter(t=>publicItem(t)&&!t.done&&!t.locationDetected&&!t.activityEvidence?.some(e=>e.source==="visit")&&t.category!=="shopping"&&t.category!=="inbox"&&t.category!=="sort");
 const timed=active.filter(t=>t.time&&t.scheduledDay===day);
 const due=active.filter(t=>!t.time&&(t.deadline&&t.deadline<=day||t.preferred===day||t.category==="now"&&(t.assignedDay||today)<=day)).sort((a,b)=>String(a.deadline||"9999").localeCompare(String(b.deadline||"9999")));
 const planned=events.filter(e=>publicItem(e)&&!e.done&&e.plannerStatus!=="confirmed"&&(e.date===day||!e.date)&&typeof e.title==="string"&&e.title.trim());
 const areas=r=>[r.dimensionId,...(r.dimensionIds||[]),...(r.areas||[])].filter(Boolean);
 const related=(a,b)=>areas(a).some(x=>areas(b).includes(x));
 const upcoming=planned.filter(e=>!e.schoolDay&&!e.allDay);
 const suggestions=[];
 const add=(id,text,reason,field="matters")=>{if(typeof text==="string"&&text.trim()&&!suggestions.some(s=>s.text===text))suggestions.push({id,text,reason,field})};
 if(due.length)add("task:"+due[0].id,due[0].text,"Outstanding priority or due task");
 const relevantGoals=goals.filter(g=>publicItem(g)&&!g.done&&typeof g.title==="string"&&g.title.trim());
 const linked=relevantGoals.find(g=>[...timed,...due,...upcoming].some(t=>related(g,t)))||relevantGoals[0];
 if(linked)add("goal:"+linked.id,"Take a manageable step towards "+linked.title,"Active goal");
 const relatedValue=values.filter(v=>publicItem(v)&&v.title&&v.intention).find(v=>[...timed,...due,...upcoming,...(linked?[linked]:[])].some(t=>related(v,t)))||values.find(v=>publicItem(v)&&v.title&&v.intention);
 if(relatedValue)add("value:"+relatedValue.id,relatedValue.intention,"Personal value: "+relatedValue.title);
 const earlier=rows.filter(r=>publicItem(r)&&r.kind==="daily-review"&&r.day<day).sort((a,b)=>String(b.day).localeCompare(String(a.day))||String(b.createdAt).localeCompare(String(a.createdAt)));
 const reflection=earlier.find(r=>r.period==="evening"&&typeof r.answers?.grow==="string"&&r.answers.grow.trim());if(reflection)add("reflection",reflection.answers.grow.trim().slice(0,300),"Previous evening review");
 const previous=earlier.find(r=>r.period==="morning"&&typeof r.answers?.response==="string"&&r.answers.response.trim());if(previous)add("response",previous.answers.response.trim().slice(0,300),"Previous if–then plan","response");
 if(upcoming.filter(e=>/^\d\d:\d\d$/.test(e.startTime||"")).length>=3)add("busy","Keep a short break between commitments.","Several timed calendar events","response");
 if(timed.length)add("scheduled:"+timed[0].id,timed[0].text,"Already planned for this day");
 if(upcoming.length)add("event:"+upcoming[0].id,"Make time for "+upcoming[0].title,"Calendar activity");
 add("space","Leave some room for rest or an unexpected change","Flexible plan");
 return suggestions.slice(0,Math.max(0,limit));
}

// Read-only review context. Do not surface hidden records or completed goals.
export function reviewContextItems({goals=[],values=[]}={}){
 const visible=r=>r&&typeof r.title==="string"&&r.title.trim()&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&!r.scrapped&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
 return {values:values.filter(visible),goals:goals.filter(r=>visible(r)&&!r.done)};
}
