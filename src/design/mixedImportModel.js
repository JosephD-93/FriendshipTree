import {normaliseRecord,importIdentity,planTravelImport} from "./travelTimeModel.js";
import {newTask} from "./taskOrganiser.js";
import {normaliseExtendedImport,isExtendedImport,planExtendedImport} from "./extendedImportModel.js";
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
export const isTravelImport=r=>["flight","timezone","hotel","train","activity"].includes(r?.type);
export function normaliseShopping(r){
 const name=typeof r.name==="string"?r.name.trim():"",amount=typeof r.amount==="string"?r.amount.trim():"",day=r.day;
 if(!name||name.length>150||amount.length>40||!dayValid(day))throw Error("Shopping requires an item name and date, with optional quantity.");
 const text=amount?name+" · "+amount:name;
 return {type:"shopping",id:"import-shopping:"+importIdentity(JSON.stringify([text.toLowerCase(),day])),name,amount,day,text};
}
// A flight observation may fill missing actual times for an exact booking,
// never silently reschedule it, clear an actual time, or change the route.
export function planFlightObservation(existing,incoming){
 if(!existing||existing.type!=="flight"||incoming.type!=="flight"||!(incoming.actualDeparture||incoming.actualArrival))return null;
 const match=existing.number===incoming.number&&existing.origin.toUpperCase()===incoming.origin.toUpperCase()&&existing.destination.toUpperCase()===incoming.destination.toUpperCase()&&existing.departureZone===incoming.departureZone&&existing.arrivalZone===incoming.arrivalZone&&Date.parse(existing.departure)===Date.parse(incoming.departure)&&Date.parse(existing.arrival)===Date.parse(incoming.arrival);
 if(!match)return null;
 for(const k of ["actualDeparture","actualArrival"])if(existing[k]&&incoming[k]&&Date.parse(existing[k])!==Date.parse(incoming[k]))return null;
 try{
  const replacement=normaliseRecord({...existing,...(incoming.actualDeparture&&!existing.actualDeparture?{actualDeparture:incoming.actualDeparture}:{}),...(incoming.actualArrival&&!existing.actualArrival?{actualArrival:incoming.actualArrival}:{})});
  return JSON.stringify(replacement)===JSON.stringify(existing)?{row:incoming,status:"duplicate"}:{row:incoming,status:"update",replacement,previous:existing};
 }catch{return null;}
}
export function flightDiscrepancy(row){
 const diff=(actual,scheduled)=>actual?Math.round((Date.parse(actual)-Date.parse(scheduled))/60000):null;
 return {departure:diff(row.actualDeparture,row.departure),arrival:diff(row.actualArrival,row.arrival)};
}
export function applyTravelImportPlan(existing,plan){
 const updates=new Map(plan.filter(p=>p.status==="update").map(p=>[p.row.id,p]));
 return [...existing.map(r=>{const update=updates.get(r.id);if(!update)return r;if(JSON.stringify(r)!==JSON.stringify(update.previous))throw Error("Flight changed; reopen import preview.");return update.replacement;}),...plan.filter(x=>x.status==="new"&&isTravelImport(x.row)).map(x=>x.row)];
}
export function parseMixedImport(raw){
 if(typeof raw!=="string"||raw.length>250000)throw Error("Import is too large.");
 const doc=JSON.parse(raw);
 if(doc?.format!=="friendshiptree-import"||![1,2].includes(doc.version)||!Array.isArray(doc.records)||!doc.records.length||doc.records.length>200)throw Error("Expected a FriendshipTree import v1 or v2 with 1–200 records.");
 const records=doc.records.map(r=>r?.type==="task"?normaliseImportTask(r):r?.type==="shopping"?normaliseShopping(r):isExtendedImport(r)?normaliseExtendedImport(r):normaliseRecord(r));
 if(new Set(records.map(r=>r.id)).size!==records.length)throw Error("Duplicate record in import.");
 return records;
}
function taskMatches(t,r){
 return t.text===r.text&&t.category==="plan"&&t.preferred===r.day&&(t.deadline||"")===r.deadline&&(t.time||"")===r.time&&(t.notes||"")===r.notes&&(!r.time||t.scheduledDay===r.day&&t.durationMinutes===r.durationMinutes)&&!t.done&&!t.scrapped;
}
export function planMixedImport(travel,tasks,records,extended={}){
 const map=new Map(tasks.map(t=>[String(t.id),t])),bookings=new Map(travel.map(t=>[t.id,t]));
 return records.map(row=>{
  if(isExtendedImport(row))return planExtendedImport(row,extended);
  if(!isTaskImport(row))return planFlightObservation(bookings.get(row.id),row)||planTravelImport(travel,[row])[0];
  const existing=map.get(row.id),matches=existing&&(row.type==="shopping"?existing.text===row.text&&existing.category==="shopping"&&existing.assignedDay===row.day&&!existing.done&&!existing.scrapped:taskMatches(existing,row));
  return {row,status:!existing?"new":matches?"duplicate":"conflict"};
 });
}
export function addImportedTasks(existing,rows){
 const plan=planMixedImport([],existing,rows);
 const additions=plan.filter(x=>x.status==="new"&&isTaskImport(x.row)).map(({row:r})=>r.type==="shopping"?{...newTask(r.text,"shopping",r.day,r.id),importedBy:"friendshiptree-import"}:({...newTask(r.text,"plan",r.day,r.id),preferred:r.day,deadline:r.deadline||null,time:r.time||null,scheduledDay:r.time?r.day:null,...(r.time?{durationMinutes:r.durationMinutes}:{}),notes:r.notes,importedBy:"friendshiptree-import"}));
 return [...additions,...existing];
}
