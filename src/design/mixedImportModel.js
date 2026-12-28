import {normaliseRecord,importIdentity,planTravelImport} from "./travelTimeModel.js";
import {isExtra,normaliseExtra,planExtra} from "./expandedImportModel.js";
import {newTask} from "./taskOrganiser.js";
const clean=(v,n=200)=>typeof v==="string"?v.trim().slice(0,n):"";
const dayValid=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const timeValid=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function normaliseImportTask(raw){
 const text=clean(raw.text,200),day=clean(raw.day,10),deadline=clean(raw.deadline,10),time=clean(raw.time,5),notes=clean(raw.notes,500);
 if(!text||!dayValid(day)||deadline&&(!dayValid(deadline)||deadline<day)||time&&!timeValid(time))throw Error("Task requires text, a valid planned date and optional time/deadline.");
 const durationMinutes=time?(raw.durationMinutes??30):null;
 if(time&&(!Number.isInteger(durationMinutes)||durationMinutes<1||durationMinutes>1440||Number(time.slice(0,2))*60+Number(time.slice(3))+durationMinutes>1439))throw Error("Timed task must fit within its local calendar date.");
 const id="import-task:"+importIdentity(JSON.stringify([text.toLowerCase(),day,time]));
 return {type:"task",id,text,day,deadline,time,durationMinutes,notes};
}
export const isTaskImport=r=>["task","shopping"].includes(r?.type);
export const isTravelImport=r=>!isTaskImport(r)&&!isExtra(r);
export function normaliseShopping(r){
 if(r.text!=null&&r.name!=null&&clean(r.text,200)!==clean(r.name,200))throw Error("Conflicting shopping names");
 const text=clean(r.text??r.name,200),amount=clean(r.amount,80),day=clean(r.day,10);
 if(!text||!dayValid(day))throw Error("Shopping item requires text and date");
 return {type:"shopping",id:"import-shopping:"+importIdentity(JSON.stringify([text.toLowerCase(),amount,day])),text,amount,day};
}
export function parseMixedImport(raw){
 if(typeof raw!=="string"||raw.length>250000)throw Error("Import is too large.");
 const doc=JSON.parse(raw);
 if(doc?.format!=="friendshiptree-import"||![1,2].includes(doc.version)||!Array.isArray(doc.records)||!doc.records.length||doc.records.length>200)throw Error("Expected a FriendshipTree import v1 or v2 with 1–200 records.");
 const records=doc.records.map(r=>r?.type==="task"?normaliseImportTask(r):r?.type==="shopping"?normaliseShopping(r):r?.type==="food"?normaliseExtra({...r,type:"nutrition",estimated:r.estimated??r.nutritionEstimated}):isExtra(r)?normaliseExtra(r):normaliseRecord(r));
 if(new Set(records.map(r=>r.id)).size!==records.length)throw Error("Duplicate record in import.");
 return records;
}
function taskMatches(t,r){
 if(r.type==="shopping")return t.text===(r.amount?r.text+" · "+r.amount:r.text)&&t.category==="shopping"&&t.createdDay===r.day&&!t.done&&!t.scrapped;
 return t.text===r.text&&t.category==="plan"&&t.preferred===r.day&&(t.deadline||"")===r.deadline&&(t.time||"")===r.time&&(t.notes||"")===r.notes&&(!r.time||t.scheduledDay===r.day&&t.durationMinutes===r.durationMinutes)&&!t.done&&!t.scrapped;
}
export function planMixedImport(travel,tasks,records,extras={}){
 const map=new Map(tasks.map(t=>[String(t.id),t]));
 return records.map(row=>{if(isExtra(row))return planExtra(row,extras);if(!isTaskImport(row))return planTravelImport(travel,[row])[0];const existing=map.get(row.id);return {row,status:!existing?"new":taskMatches(existing,row)?"duplicate":"conflict"};});
}
export function addImportedTasks(existing,rows){
 const plan=planMixedImport([],existing,rows);
 const additions=plan.filter(x=>x.status==="new"&&isTaskImport(x.row)).map(({row:r})=>r.type==="shopping"?{...newTask(r.amount?r.text+" · "+r.amount:r.text,"shopping",r.day,r.id),importedBy:"friendshiptree-import"}:({...newTask(r.text,"plan",r.day,r.id),preferred:r.day,deadline:r.deadline||null,time:r.time||null,scheduledDay:r.time?r.day:null,...(r.time?{durationMinutes:r.durationMinutes}:{}),notes:r.notes,importedBy:"friendshiptree-import"}));
 return [...additions,...existing];
}
