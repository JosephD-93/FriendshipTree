// Offline, deterministic reflection prompts. No activity text leaves the device.
export const REFLECTION_KEY="ft_reflection_history";
export const reflectionTopics=[
 {id:"connection",area:"social",question:"Did this time together help you feel connected?",followUp:"What made the interaction feel that way?"},
 {id:"effort",area:"health",question:"How did your effort compare with what you needed today?",followUp:"What influenced your energy or effort?"},
 {id:"growth",area:"growth",question:"What did you learn or improve through this activity?",followUp:"What would you like to try next time?"},
 {id:"meaning",area:"purpose",question:"Did this activity feel aligned with what matters to you?",followUp:"What part felt most meaningful?"},
 {id:"recovery",area:"rest",question:"Did this give you the rest or enjoyment you needed?",followUp:"What would help you recharge next time?"}
];
export function readReflections(storage){try{const value=JSON.parse(storage.getItem(REFLECTION_KEY)||"[]");if(!Array.isArray(value))return [];const next=value.map((item,i)=>item&&typeof item==="object"&&!item.id?{...item,id:"legacy-reflection-"+i+"-"+String(item.createdAt||"unknown").replace(/[^a-zA-Z0-9-]/g,"-")}:item);if(next.some((x,i)=>x!==value[i]))storage.setItem(REFLECTION_KEY,JSON.stringify(next));return next}catch{return []}}
export function saveReflection(storage,entry){const items=readReflections(storage);const next=[...items,{...entry,id:entry.id||globalThis.crypto?.randomUUID?.()||"reflection-"+Date.now()+"-"+Math.random().toString(36).slice(2),createdAt:entry.createdAt||new Date().toISOString()}];storage.setItem(REFLECTION_KEY,JSON.stringify(next));return next}
export function recommendReflections({activities=[],history=[],now=Date.now(),limit=2}={}){
 const areas=new Set(activities.flatMap(a=>[a?.dimensionId,...(Array.isArray(a?.dimensionIds)?a.dimensionIds:[])].filter(Boolean)));
 return reflectionTopics.map(topic=>{
  const prior=history.filter(h=>h.topicId===topic.id).sort((a,b)=>Date.parse(b.createdAt||0)-Date.parse(a.createdAt||0));
  const age=prior.length?Math.max(0,(now-Date.parse(prior[0].createdAt||0))/86400000):Infinity;
  const recent=Number.isFinite(age)&&age<7;
  const score=(areas.has(topic.area)?5:0)+(age>=30?3:age>=7?2:0)-(recent?5:0)-Math.min(2,prior.filter(h=>now-Date.parse(h.createdAt||0)<30*86400000).length);
  return {...topic,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,Math.max(0,limit));
}
