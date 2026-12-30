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
  rows.push({id:String(log.id),date:day,time:log.time,timestamp:log.timestamp,entryType:drink?"drink":"food",description,source:"quick-log",iconId:log.iconId,drinkKey:log.drinkKey,drinkSize:log.drinkSize,ingredients:log.ingredients,components:log.components,presetId:log.presetId,foodPhoto:log.foodPhoto});
  seen.add(String(log.id));
 }
 return rows.sort(compareConsumption);
}

// Explicit meal categories are independent of consumption time and recipe identity.
export const MEAL_SECTIONS=[["breakfast","Breakfast",480],["lunch","Lunch",720],["dinner","Dinner",1080]];
export const mealCategory=entry=>{
 if(["drink","alcohol","caffeine"].includes(entry?.kind)||entry?.entryType==="drink")return "drink";
 if(["breakfast","lunch","dinner","snack","uncategorized"].includes(entry?.mealCategory))return entry.mealCategory;
 return entry?.kind==="snack"?"snack":"uncategorized";
};
export function foodDiaryBlocks(entries){
 const sections=[...MEAL_SECTIONS,["uncategorized","Uncategorized",1439]];
 const blocks=sections.map(([id,label,fallback])=>{
  const items=entries.filter(x=>mealCategory(x.row)===id).sort((a,b)=>compareConsumption(a.row,b.row));
  return {id:"section:"+id,category:id,label,items,position:id==="uncategorized"&&items.length?(consumptionMinute(items[0].row)??fallback):fallback};
 }).filter(b=>b.category!=="uncategorized"||b.items.length);
 for(const item of entries){
  const category=mealCategory(item.row);if(!["snack","drink"].includes(category))continue;
  blocks.push({id:(item.legacy?"legacy:":"entry:")+item.row.id,category,items:[item],position:!item.legacy&&Number.isFinite(item.row.diaryPosition)?item.row.diaryPosition:consumptionMinute(item.row)??1439, movable:!item.legacy});
 }
 return blocks.sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
}
// Display order only: moving a snack or drink never fabricates a consumption timestamp.
export function moveFoodDiaryBlock(rows,day,id,blocks,beforeId){
 const source=blocks.find(b=>b.id==="entry:"+id&&b.movable);
 if(!source||source.id===beforeId)return rows;
 const rest=blocks.filter(b=>b.id!==source.id);
 const index=beforeId===null?rest.length:rest.findIndex(b=>b.id===beforeId);
 if(index<0)return rows;
 const prev=rest[index-1]?.position,next=rest[index]?.position;
 const position=prev===undefined?(next??0)-1:next===undefined?prev+1:prev===next?next-0.000001:(prev+next)/2;
 return rows.map(r=>r.day===day&&String(r.id)===String(id)&&["snack","drink"].includes(mealCategory(r))?{...r,diaryPosition:position}:r);
}

 // Adding to an existing main-meal section should inherit an unambiguous
 // consumption time, not the time of logging. Snacks/drinks are separate visits.
 export function mealAddContext(blocks,category){
  if(!MEAL_SECTIONS.some(([id])=>id===category))return {existing:false,time:""};
  const items=blocks.find(b=>b.category===category)?.items||[];
  const times=items.map(x=>consumptionMinute(x.row));
  const single=times.length>0&&times[0]!==null&&times.every(m=>m===times[0]);
  return {existing:items.length>0,time:single?consumptionLabel(items[0].row):""};
 }
