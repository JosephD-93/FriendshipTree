import {markBackupMutation} from "../services/backupMutationJournal.js";
// Shared, unit-safe presets. Nutrition stays unknown unless explicitly entered.
export const DRINKS=[
 ["coffee","Coffee",[150,250,350]],["tea","Tea",[150,250,350]],["juice","Juice",[150,250,350]],["fizzy","Soft drink",[150,330,500]],["water","Water",[250,500,750]]
];
export const SIZES=["Small","Medium","Large"];
export const DRINK_PRESETS_KEY="ft_drink_presets_v1",DRINK_PRESETS_EVENT="ft-drink-presets-changed";
const validNumber=(v,max,positive=false)=>typeof v==="number"&&Number.isFinite(v)&&v>=(positive?1:0)&&v<=max;
export function drinkPresets(raw={}){
 return Object.fromEntries(DRINKS.map(([key,label,volumes])=>[key,volumes.map((ml,i)=>{
 const r=raw?.[key]?.[i]||{},out={ml:validNumber(r.ml,10000,true)?r.ml:ml};
 for(const [k,max] of [["kcal",10000],["mg",2000],["sugar",1000]])if(validNumber(r[k],max))out[k]=r[k];
 if(typeof r.note==="string"&&r.note.trim())out.note=r.note.trim().slice(0,2000);
 return out;
 })]));
}
export function readDrinkPresets(storage=localStorage){try{return drinkPresets(JSON.parse(storage.getItem(DRINK_PRESETS_KEY)||"{}"))}catch{return drinkPresets()}}
function savedPresets(raw){
 try{const v=JSON.parse(raw);return DRINKS.some(([key])=>Array.isArray(v?.[key])&&v[key].some(r=>validNumber(r?.ml,10000,true)))?drinkPresets(v):null}catch{return null}
}
// Explicitly saved preferences are mirrored to native app storage. Defaults are
// never written merely by opening the editor. Existing browser data is authoritative
// (including an intentional reset or a user-approved restore).
export async function hydrateDrinkPresets(storage,prefs){
 if(!prefs)return readDrinkPresets(storage);
 const local=savedPresets(storage.getItem(DRINK_PRESETS_KEY));
 if(local){await prefs.set({key:DRINK_PRESETS_KEY,value:JSON.stringify(local)});return local}
 const native=savedPresets((await prefs.get({key:DRINK_PRESETS_KEY})).value);
 if(native){writeDrinkPresets(storage,native);return native}
 return drinkPresets();
}
function writeDrinkPresets(storage,next){
 const before=storage.getItem(DRINK_PRESETS_KEY),raw=JSON.stringify(next);
 storage.setItem(DRINK_PRESETS_KEY,raw);
 markBackupMutation(DRINK_PRESETS_KEY,before,raw,storage);
 if(typeof window!=="undefined")window.dispatchEvent(new Event(DRINK_PRESETS_EVENT));
}
export async function saveDrinkPreset(storage,prefs,key,size,draft){
 if(!DRINKS.some(d=>d[0]===key)||!Number.isInteger(size)||size<0||size>2)throw Error("Unknown drink preset");
 const current=readDrinkPresets(storage),next=drinkPresets({...current,[key]:current[key].map((v,i)=>i===size?parseDrinkDraft(draft):v)});
 writeDrinkPresets(storage,next);
 if(prefs){try{await prefs.set({key:DRINK_PRESETS_KEY,value:JSON.stringify(next)})}catch{return {presets:next,protected:false}}}
 return {presets:next,protected:!!prefs};
}
export function parseDrinkDraft(draft){
 const out={};
 for(const [k,max,required] of [["ml",10000,true],["kcal",10000,false],["mg",2000,false],["sugar",1000,false]]){
  const raw=draft[k];if(raw===""||raw==null){if(required)throw Error("Enter volume in ml");continue}
  const v=Number(raw);if(!validNumber(v,max,required))throw Error("Check "+(k==="mg"?"caffeine":k)+" amount");
  out[k]=v;
 }
 if(typeof draft.note==="string"&&draft.note.trim())out.note=draft.note.trim().slice(0,2000);
 return out;
}
export const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
export const localTime=d=>[d.getHours(),d.getMinutes()].map(v=>String(v).padStart(2,"0")).join(":");
export function logTime(day,time,now=new Date()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error("Choose a valid date and time");
 const d=new Date(day+"T"+time+":00");
 if(!Number.isFinite(+d)||localDay(d)!==day||localTime(d)!==time||+d>+now)throw Error("Choose a valid time that has already happened");
 return +d;
}
export function makeDrinkLog({key,size,day,time,draft,id,now=new Date()}){
 const drink=DRINKS.find(d=>d[0]===key);
 if(!drink||!Number.isInteger(size)||size<0||size>2||!id)throw Error("Unknown drink preset");
 return {id,kind:"drink",type:drink[1],drinkKey:key,drinkSize:size,day,time,timestamp:logTime(day,time,now),...parseDrinkDraft(draft)};
}
export function makeFoodLog({kind="meal",description,day,time,id,now=new Date()}){
 const note=String(description||"").trim();
 if(!["meal","snack"].includes(kind)||!note||!id)throw Error("Enter food or meal details");
 return {id,kind,day,time,timestamp:logTime(day,time,now),note:note.slice(0,2000)};
}
export function drinkIdentity(r){
 if(DRINKS.some(d=>d[0]===r?.drinkKey)&&Number.isInteger(r.drinkSize)&&r.drinkSize>=0&&r.drinkSize<=2)return [r.drinkKey,r.drinkSize];
 const d=DRINKS.find(d=>d[1].toLowerCase()===String(r?.type||"").toLowerCase());if(!d)return null;
 const size=d[2].reduce((best,ml,i)=>Math.abs(ml-r.ml)<Math.abs(d[2][best]-r.ml)?i:best,1);
 return [d[0],size];
}
export function fluidSummary(rows,day){
 const drinks=rows.filter(r=>r.day===day&&["drink","caffeine"].includes(r.kind));
 return {ml:drinks.reduce((s,r)=>s+(validNumber(r.ml,10000,true)?r.ml:0),0),kcal:drinks.reduce((s,r)=>s+(validNumber(r.kcal,10000)?r.kcal:0),0),knownCalories:drinks.filter(r=>validNumber(r.kcal,10000)).length,count:drinks.length};
}

export function changeFoodLogTime(rows,id,day,time,now=new Date()){
 const target=rows.find(r=>r.id===id&&r.day===day&&["meal","snack","drink","alcohol","caffeine"].includes(r.kind));
 if(!target)throw Error("Food or drink entry not found");
 const timestamp=logTime(day,time,now);
 const updated={...target,time,timestamp};
 if(target.time!==time)delete updated.diaryPosition;
 return rows.map(r=>r===target?updated:r).sort((a,b)=>b.timestamp-a.timestamp);
}
export function removeFoodLog(rows,id,day){
 return rows.filter(r=>!(r.id===id&&r.day===day&&["meal","snack","drink","alcohol","caffeine"].includes(r.kind)));
}

// Snap the food editor to ten-minute slots without selecting a future time or crossing midnight.
export function foodEditorTime(time,day,now=new Date()){
 if(!/^\d{2}:\d{2}$/.test(time||""))return "";
 const [h,m]=time.split(":").map(Number);if(h>23||m>59)return "";
 let minute=Math.min(1430,Math.round((h*60+m)/10)*10);
 if(day===localDay(now))minute=Math.min(minute,Math.floor((now.getHours()*60+now.getMinutes())/10)*10);
 return [Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,"0")).join(":");
}

// A drag supplies an explicit consumption time; named meal sections require one.
export function initialFoodEditorTime(initialTime,day,category,now=new Date()){
 return foodEditorTime(initialTime||(["breakfast","lunch","dinner","snack"].includes(category)?"":localTime(now)),day,now);
}
