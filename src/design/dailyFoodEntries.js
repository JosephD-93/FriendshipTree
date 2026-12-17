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
 return rows;
}
