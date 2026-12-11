// Friendly display labels only: underlying filenames and IDs remain untouched.
const MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function cleanDeviceName(value){
  if(typeof value!=="string")return "";
  let name=value.replace(/[\x00-\x1f\x7f]/g," ").trim();
  if(name==="SM-X820")name="Galaxy Tab S10+";
  if(name==="SM-X826B")name="Galaxy Tab S10+";
  // Drive appProperties has a UTF-8 size limit; keep room for the key.
  let result="";
  for(const char of name){if(new TextEncoder().encode(result+char).length>80)break;result+=char;}
  return result;
}
export async function getBackupDeviceName(plugin){
  try{return cleanDeviceName((await plugin.getBackupDeviceName())?.name)||"Unknown device";}catch{return "Unknown device";}
}
function validDate(raw){if(typeof raw!=="string"||!raw)return null;const d=new Date(raw);return Number.isFinite(d.getTime())?d:null;}
function dateFromName(name){
  const match=/^(?:snapshot-(?:auto-)?|friendshiptree-auto-)(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3})Z(?:-|$)/.exec(name||"");
  return match?validDate(match[1]+":"+match[2]+":"+match[3]+"."+match[4]+"Z"):null;
}
export function backupDate(item={}){
  return validDate(item.exportedAt)||validDate(item.appProperties?.exportedAt)||dateFromName(item.name)||validDate(item.createdTime);
}
export function backupLabel(item={},timeZone){
  const date=backupDate(item);
  const device=cleanDeviceName(item.sourceDevice)||cleanDeviceName(item.appProperties?.sourceDevice)||"Unknown device";
  if(!date)return "Date unknown - "+device;
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",...(timeZone?{timeZone}:{})}).formatToParts(date).map(p=>[p.type,p.value]));
  const day=Number(parts.day),tail=day%100>=11&&day%100<=13?"th":({1:"st",2:"nd",3:"rd"}[day%10]||"th");
  return day+tail+" "+MONTHS[Number(parts.month)-1]+" "+parts.year.slice(-2)+" - "+parts.hour+":"+parts.minute+" - "+device;
}
export function newestBackupFirst(a,b){return (backupDate(b)?.getTime()??-Infinity)-(backupDate(a)?.getTime()??-Infinity)||String(b.name||"").localeCompare(String(a.name||""));}

// The same folder normalisation must be used by the writer and discovery.
export function backupFolder(value){const name=String(value||"FriendshipTree Backups").trim().replace(/[\\/:*?"<>|]/g,"-").slice(0,80);return name&&![".",".."].includes(name)?name:"FriendshipTree Backups";}
export function groupRecoveryPoints(items){
 const latest=[],history=[],seen=new Set();
 for(const item of [...items].sort(newestBackupFirst)){
  const location=item.location||"device";
  const device=cleanDeviceName(item.sourceDevice||item.appProperties?.sourceDevice);
  const id=item.appProperties?.backupDeviceId||item.backupDeviceId;
  // Old cloud records without reliable source identity and imported packages
  // remain available in history rather than being silently combined.
  const key=location==="device"&&!item.imported?"device:current":location==="drive"&&(id||device&&device!=="Unknown device")?"drive:"+(id||device):null;
  if(!key||seen.has(key)||item.incomplete){history.push(item);continue;}
  seen.add(key);latest.push(item);
 }
 return {latest,history};
}
