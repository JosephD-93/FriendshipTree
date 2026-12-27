import {parseMixedImport,planMixedImport} from "./mixedImportModel.js";
import {isExtra,readExtraState} from "./expandedImportModel.js";
import {readTravelRecords} from "./travelTimeModel.js";
export function inboxOrigin(value){
 const u=new URL(value.trim());
 if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.pathname!=="/")throw Error("Enter the HTTPS server origin, without /mcp or other paths.");
 return u.origin;
}
export const validMessageId=id=>typeof id==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id);
export function cleanInboxItems(items){if(!Array.isArray(items))throw Error("Invalid inbox response.");return items.filter(i=>i&&validMessageId(i.id)&&Number.isFinite(i.created)&&Number.isInteger(i.count)&&i.count>0&&i.count<=200);}
export function persistedImportMatches(raw,storage){
 try{
  const tasks=JSON.parse(storage.getItem("ft_planner_tasks")||"[]");
  if(!Array.isArray(tasks))return false;
  const records=parseMixedImport(raw),plan=planMixedImport(readTravelRecords(storage),tasks,records,records.some(isExtra)?readExtraState(storage):{});
  return plan.length>0&&plan.every(x=>x.status==="duplicate");
 }catch{return false;}
}
export function mayAutoArchive({id,approvedId,raw,storage}){return validMessageId(id)&&id===approvedId&&persistedImportMatches(raw,storage);}
