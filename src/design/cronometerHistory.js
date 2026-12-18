import {markBackupMutation} from "../services/backupMutationJournal.js";
export const CRONO_KEY="ft_cronometer_history_v1",CRONO_EVENT="ft-cronometer-history-changed";
const empty=()=>({foods:[],days:{},aliases:{},mealAliases:{},threshold:null,overrides:{}});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function readCronometer(storage=localStorage){try{const v=JSON.parse(storage.getItem(CRONO_KEY)||"null");return v&&Array.isArray(v.foods)?{...empty(),...v}:empty()}catch{return empty()}}
export function writeCronometer(data,storage=localStorage){const before=storage.getItem(CRONO_KEY),raw=JSON.stringify(data);storage.setItem(CRONO_KEY,raw);markBackupMutation(CRONO_KEY,before,raw,storage);if(typeof window!=="undefined")window.dispatchEvent(new Event(CRONO_EVENT))}
export function parseCSV(input){
 const rows=[];let row=[],cell="",quoted=false;
 const s=String(input).replace(/^\uFEFF/,"");
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
 else if(c==='"'&&!cell){quoted=true}else if(c===","){row.push(cell);cell=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&s[i+1]==="\n")i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=""}else cell+=c}
 if(quoted)throw Error("Unclosed quoted CSV field");row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
 return rows;
}
const norm=s=>String(s||"").trim().toLowerCase().replace(/μ|µ|Âµ/g,"u").replace(/\s+/g," ");
const date=s=>{const d=String(s||"").trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return null;const n=new Date(d+"T00:00:00Z");return Number.isFinite(+n)&&n.toISOString().slice(0,10)===d?d:null};
const number=s=>{if(s==null||!String(s).trim())return null;const v=Number(String(s).trim());return Number.isFinite(v)&&v>=0?v:null};
const energyKey="energy (kcal)";
const excluded=new Set(["day","date","time","group","diary group","food name","food","amount","category","completed","complete","day completed","notes"]);
const nutrients=(headers,row)=>Object.fromEntries(headers.flatMap((h,i)=>{const k=norm(h),v=number(row[i]);return !excluded.has(k)&&/\([^)]+\)$/.test(k)&&v!==null?[[k,v]]:[]}));
const keyOf=r=>JSON.stringify([r.day,r.time,r.group,norm(r.name),r.amount,r.category]);
export function parseCronometer(input){
 const [headers,...rows]=parseCSV(input);if(!headers)throw Error("Empty CSV");
 const h=headers.map(norm),idx=(...names)=>h.findIndex(x=>names.includes(x)),dayIndex=idx("day","date"),foodIndex=idx("food name","food"),groupIndex=idx("group","diary group"),energyIndex=idx(energyKey);
 if(dayIndex<0||foodIndex<0&&energyIndex<0)throw Error("Choose Cronometer Food & Recipe Entries or Daily Nutrition CSV with Day and Food Name or Energy (kcal)");
 const foods=[],daily={},occ=new Map();let skipped=0;
 for(const row of rows){const day=date(row[dayIndex]);if(!day||row.length!==headers.length){skipped++;continue}
 const get=(...names)=>String(row[idx(...names)]||"").trim(),group=get("group","diary group"),n=nutrients(headers,row);
 if(foodIndex>=0){const name=get("food name","food");if(!name){skipped++;continue}const r={day,time:get("time"),group,name,amount:get("amount"),category:get("category"),nutrients:n};const k=keyOf(r),i=(occ.get(k)||0)+1;occ.set(k,i);foods.push({...r,id:JSON.stringify([k,i])})}
 else {const g=norm(group),total=!g||["total","daily total","day total","all","all groups","daily","all diary groups"].includes(g);const entry=daily[day]||{total:null,groups:{}};if(total)entry.total=n;else entry.groups[group]=n;daily[day]=entry}
 }
 if(!foods.length&&!Object.keys(daily).length)throw Error("No valid records found. Use unmodified CSV with ISO dates (YYYY-MM-DD).");
 return {foods,daily,skipped};
}
function sumNutrients(rows){const out={};for(const row of rows)for(const [k,v] of Object.entries(row||{}))if(Number.isFinite(v))out[k]=(out[k]||0)+v;return out}
export function mergeCronometer(previous,parsed){
 const map=new Map(previous.foods.map(r=>[r.id,r]));for(const r of parsed.foods){const old=map.get(r.id);map.set(r.id,{...old,...r,nutrients:{...old?.nutrients,...r.nutrients}})}
 const days={...previous.days};for(const [d,v] of Object.entries(parsed.daily)){const old=days[d]||{total:null,groups:{}};days[d]={total:v.total?{...old.total,...v.total}:old.total,groups:{...old.groups,...v.groups}}}
 return {...previous,foods:[...map.values()],days}
}
export function dailyNutrition(data){
 const byDay={};for(const r of data.foods)(byDay[r.day]??=[]).push(r.nutrients);
 const result={};for(const d of new Set([...Object.keys(byDay),...Object.keys(data.days)])){
 const entry=data.days[d],foods=byDay[d]||[],groups=Object.values(entry?.groups||{});
 // Prefer explicit totals; don't add food rows or meal-group totals to them.
 if(entry?.total)result[d]={nutrients:entry.total,source:"Daily Nutrition"};
 else if(groups.length&&groups.every(g=>Number.isFinite(g[energyKey])))result[d]={nutrients:sumNutrients(groups),source:"Diary group totals"};
 else if(foods.length&&foods.every(n=>Number.isFinite(n[energyKey])))result[d]={nutrients:sumNutrients(foods),source:"Food entries"};
 else result[d]={nutrients:{},source:"Food history only"};
 }return result
}
export function nutritionStats(data,{from="",to="9999-12-31",today=""}={}){
 const days=dailyNutrition(data),included=[],excluded=[],missing=[],totals={},counts={};
 for(const [day,record] of Object.entries(days)){if(day<from||day>to)continue;const kcal=record.nutrients[energyKey],override=data.overrides[day];
 if(!Number.isFinite(kcal)){missing.push(day);continue}
 if(override==="exclude"||override!=="include"&&(day===today||data.threshold!=null&&kcal<data.threshold)){excluded.push(day);continue}
 included.push(day);for(const [key,n] of Object.entries(record.nutrients)){totals[key]=(totals[key]||0)+n;counts[key]=(counts[key]||0)+1}
 }
 return {days,included,excluded,missing,averages:Object.fromEntries(Object.keys(totals).map(k=>[k,totals[k]/counts[k]])),counts}
}
export const foodIdentity=r=>norm(r.name);
export function foodLibrary(data){const m=new Map();for(const r of data.foods){const key=foodIdentity(r),v=m.get(key)||{key,name:r.name,count:0,days:new Set()};v.count++;v.days.add(r.day);m.set(key,v)}return [...m.values()].map(v=>({...v,days:v.days.size,nickname:own(data.aliases,v.key)?data.aliases[v.key]:""})).sort((a,b)=>b.days-a.days||a.name.localeCompare(b.name))}
export function recurringMeals(data){const groups=new Map(),out=new Map();for(const r of data.foods){if(!r.group||["uncategorized","unassigned","other"].includes(norm(r.group)))continue;const key=JSON.stringify([r.day,r.group]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}
 for(const rows of groups.values()){const names=[...new Set(rows.map(foodIdentity))].sort();if(names.length<2)continue;const key=JSON.stringify([norm(rows[0].group),names]),v=out.get(key)||{key,group:rows[0].group,names,days:0};v.days++;out.set(key,v)}
 return [...out.values()].filter(v=>v.days>=2).map(v=>({...v,nickname:own(data.mealAliases,v.key)?data.mealAliases[v.key]:""})).sort((a,b)=>b.days-a.days)
}
