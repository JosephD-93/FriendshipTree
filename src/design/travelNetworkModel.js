export const NETWORK_PREF_KEY="ft_travel_network_v1";
export const NETWORK_EVENT="ft-travel-network-change";
export const readNetworkPrefs=storage=>{try{const v=JSON.parse(storage.getItem(NETWORK_PREF_KEY)||"{}");return {wifiOnly:v.wifiOnly===true,limitMB:Number.isFinite(v.limitMB)&&v.limitMB>0?v.limitMB:0,scope:v.scope==="device"?"device":"app"};}catch{return {wifiOnly:false,limitMB:0,scope:"app"}}};
export function allowsAutomatic(prefs,status){return !prefs.wifiOnly||!!(status?.online&&status.wifi&&!status.metered);}
export function usageInterval(day,range,now=Date.now()){const start=new Date(day+"T00:00:00");if(range==="month")start.setDate(1);else if(range==="week")start.setDate(start.getDate()-6);const end=new Date(day+"T00:00:00");end.setDate(end.getDate()+1);return {from:start.getTime(),to:Math.min(end.getTime(),now)};}
export function usageBytes(entry){return Number.isFinite(entry?.download)&&Number.isFinite(entry?.upload)&&entry.download>=0&&entry.upload>=0?entry.download+entry.upload:null;}
