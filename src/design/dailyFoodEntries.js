// Shared consumption-time ordering, independent of creation/sync timestamps.
export function consumptionMinute(entry){
 const t=entry?.time;
 if(typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))return Number(t.slice(0,2))*60+Number(t.slice(3));
 // Quick logs must have an explicit local time. Never replace it with the save time.
 if(entry?.source==="quick-log"||entry?.day)return null;
 const stamp=entry?.timestamp!=null?new Date(entry.timestamp):null;
 return stamp&&Number.isFinite(+stamp)?stamp.getHours()*60+stamp.getMinutes():null;
}
export function compareConsumption(a,b){return (consumptionMinute(a)??Infinity)-(consumptionMinute(b)??Infinity)||String(a.id).localeCompare(String(b.id))}
export function consumptionLabel(entry){const m=consumptionMinute(entry);return m===null?"Time unknown":String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")}
// Group visually overlapping markers. Every member retains its exact time and id.
// Three individual markers fit across the lane; larger groups open a chooser.
export function foodMarkerGroups(entries,at,cut=0,height=Infinity,iconMinute=consumptionMinute){
 const groups=[];
 const items=entries.map(entry=>({entry,minute:iconMinute(entry)})).filter(x=>Number.isFinite(x.minute)).map(x=>({...x,y:Math.max(12,Math.min(height-12,at(Math.max(cut,x.minute))))})).sort((a,b)=>a.y-b.y||compareConsumption(a.entry,b.entry));
 for(const item of items){const last=groups.at(-1);if(last&&item.y-last.lastY<26){last.items.push(item);last.lastY=item.y}else groups.push({items:[item],y:item.y,lastY:item.y})}
 return groups.map(g=>({...g,id:g.items.map(x=>x.entry.id).join("|"),slots:Math.min(3,g.items.length)}));
}
// Display projection only: quick logs remain in their own store.
export function dailyFoodEntries(day,diary=[],logs=[]){
 const rows=diary.filter(entry=>entry&&(entry.date||(typeof entry.timestamp==="string"?entry.timestamp.slice(0,10):null))===day);
 const seen=new Set(rows.map(entry=>String(entry.id)));
 for(const log of logs){
  if(!log||log.day!==day||!["meal","snack","drink","alcohol","caffeine"].includes(log.kind)||!log.id||!/^([01]\d|2[0-3]):[0-5]\d$/.test(log.time)||seen.has(String(log.id)))continue;
  const drink=["drink","alcohol","caffeine"].includes(log.kind);
  const description=drink?[log.type||"Drink",Number.isFinite(log.ml)&&log.ml>0?log.ml+" ml":null,log.note].filter(Boolean).join(" · "):String(log.note||log.type|| (log.kind==="snack"?"Snack":"Meal"));
  rows.push({id:String(log.id),date:day,time:log.time,timestamp:log.timestamp,entryType:drink?"drink":"food",description,source:"quick-log",iconId:log.iconId,drinkKey:log.drinkKey,drinkSize:log.drinkSize,ingredients:log.ingredients,components:log.components,presetId:log.presetId});
  seen.add(String(log.id));
 }
 return rows.sort(compareConsumption);
}
