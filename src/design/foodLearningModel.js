// Local, syncable corrections. A lesson is created only after an explicit
// correction or a confirmed measured household portion, not a guessed amount.
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const validAmount=n=>Number.isFinite(Number(n))&&Number(n)>0&&Number(n)<=10000;
const key=(...parts)=>parts.map(x=>encodeURIComponent(String(x||""))).join(":");
const phraseKey=name=>key("match",norm(name));
const portionKey=(name,id,measure,size)=>key("portion",norm(name),id,norm(measure),norm(size));
const publicMeal=l=>l&&["meal","snack"].includes(l.kind)&&!l.private&&!l.isPrivate&&!l.privateActivity&&!l.privateActivityId&&!l.hidden&&!l.camouflaged&&!l.secret&&(!l.visibility||["public","visible","normal"].includes(l.visibility));
const byId=lessons=>new Map((Array.isArray(lessons)?lessons:[]).filter(x=>x?.id).map(x=>[x.id,x]));
export function learnedFood(name,lessons,profiles,basis){
 const l=byId(lessons).get(phraseKey(name)),p=l&&profiles?.[l.profileId];
 return p?.id&&p.basis===l.unit&&(!basis||p.basis===basis)?{profile:p,quality:l.quality}:null;
}
export function learnedPortion(name,profile,measure,size,lessons){
 if(!profile?.id||!measure)return null;
 const l=byId(lessons).get(portionKey(name,profile.id,measure,size));
 return l&&l.unit===profile.basis&&validAmount(l.amount)?Number(l.amount):null;
}
export function learnConfirmedTextRows(library,rows,now=Date.now()){
 const lessons=byId(library.foodLearning),profiles={...library.nutritionProfiles};let changed=false;
 for(const r of rows||[]){
  const name=norm(r.textName),p=r.profile;
  if(!name||name.length>200||!p?.id||!["g","ml"].includes(r.unit)||r.unit!==p.basis)continue;
  const match=r.textMatchConfirmed===true,portion=r.textPortionConfirmed===true&&r.textPortionEligible===true&&!r.amountEstimated&&validAmount(r.amount)&&validAmount(r.textQuantity)&&!!r.textMeasure;
  if(!match&&!portion)continue;
  const previous=profiles[p.id]||{};
  // Preserve explicit preferences, aliases and personal portions already saved.
  profiles[p.id]={...p,...previous,nutrients:{...p.nutrients,...previous.nutrients}};
  if(match){const id=phraseKey(name);lessons.set(id,{id,type:"match",name,profileId:p.id,unit:r.unit,quality:r.matchQuality==="direct"?"direct":"equivalent",updatedAt:now});changed=true;}
  if(portion){const amount=Number(r.amount)/Number(r.textQuantity);if(validAmount(amount)){const id=portionKey(name,p.id,r.textMeasure,r.textSize);lessons.set(id,{id,type:"portion",name,profileId:p.id,unit:r.unit,measure:r.textMeasure,size:r.textSize||"",amount,updatedAt:now});changed=true;}}
 }
 return changed?{...library,nutritionProfiles:profiles,foodLearning:[...lessons.values()].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,500)}:library;
}
export function namedSavedMeal(text,presets){
 const full=norm(String(text||"").replace(/^\s*(?:i (?:had|ate)|i've (?:had|eaten))\s+/i,""));
 if(!full)return null;
 const exact=(presets||[]).filter(p=>p?.id&&norm(p.name)===full);if(exact.length)return exact.length===1?exact[0]:null;
 const query=full.replace(/^my usual /,"").replace(/^my /,"");
 const matches=(presets||[]).filter(p=>p?.id&&norm(p.name)===query);
 return matches.length===1?matches[0]:null;
}
export function recentMealLogs(logs,presets,{category,day,query="",limit=6}={}){
 const seen=new Set((presets||[]).map(p=>norm(p.name))),out=[];
 for(const l of (logs||[]).filter(l=>publicMeal(l)&&!l.batchId&&!l.batchFraction&&(!day||l.day<=day)&&(!category||l.mealCategory===category||(!l.mealCategory&&category==="snack"&&l.kind==="snack"))).sort((a,b)=>b.timestamp-a.timestamp)){
  const name=String(l.note||"").trim(),k=norm(name);if(!name||seen.has(k)||!Object.keys(l.nutrition||{}).length||query&&!norm(query).split(" ").every(w=>k.includes(w)))continue;
  seen.add(k);out.push(l);if(out.length>=limit)break;
 }
 return out;
}
export function rankSavedMeals(presets,logs,{category,day}={}){
 const stats=new Map();
 for(const l of logs||[]){if(!publicMeal(l)||!l.presetId||day&&l.day>day||category&&l.mealCategory!==category)continue;const s=stats.get(l.presetId)||{count:0,last:0};stats.set(l.presetId,{count:s.count+1,last:Math.max(s.last,l.timestamp||0)});}
 return [...presets].sort((a,b)=>Number(!!b.favourite)-Number(!!a.favourite)||(stats.get(b.id)?.count||0)-(stats.get(a.id)?.count||0)||(stats.get(b.id)?.last||0)-(stats.get(a.id)?.last||0)||a.name.localeCompare(b.name));
}
