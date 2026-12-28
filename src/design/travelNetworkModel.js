export const NETWORK_PREF_KEY="ft_travel_network_v1";
export const NETWORK_EVENT="ft-travel-network-change";
export const readNetworkPrefs=storage=>{try{const v=JSON.parse(storage.getItem(NETWORK_PREF_KEY)||"{}");return {wifiOnly:v.wifiOnly===true,limitMB:Number.isFinite(v.limitMB)&&v.limitMB>0?v.limitMB:0,scope:v.scope==="device"?"device":"app"};}catch{return {wifiOnly:false,limitMB:0,scope:"app"}}};
export function allowsAutomatic(prefs,status){return !prefs.wifiOnly||!!(status?.online&&status.wifi&&!status.metered);}
export function usageInterval(day,range,now=Date.now()){const start=new Date(day+"T00:00:00");if(range==="month")start.setDate(1);else if(range==="week")start.setDate(start.getDate()-6);const end=new Date(day+"T00:00:00");end.setDate(end.getDate()+1);return {from:start.getTime(),to:Math.min(end.getTime(),now)};}
export function usageBytes(entry){return Number.isFinite(entry?.download)&&Number.isFinite(entry?.upload)&&entry.download>=0&&entry.upload>=0?entry.download+entry.upload:null;}

// Seven local calendar dates, oldest first. Future dates have no sample.
export function usageWeekDays(day,now=Date.now()){
 const date=new Date(day+"T00:00:00");if(!Number.isFinite(date.getTime()))return [];
 return Array.from({length:7},(_,i)=>{const d=new Date(date);d.setDate(d.getDate()-6+i);const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");return {day:key,...usageInterval(key,"day",now)};});
}
export function sumUsageDays(rows,network){if(rows.length!==7)return null;const values=rows.map(r=>usageBytes(r.usage?.[network]));return values.some(v=>v===null)?null:values.reduce((a,b)=>a+b,0);}
