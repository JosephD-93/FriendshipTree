import {readSleepArchive} from "./sleepArchive.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {readNetworkPrefs,allowsAutomatic,NETWORK_EVENT,NETWORK_PREF_KEY} from "./travelNetworkModel.js";
export const travelNetwork=registerPlugin("TravelNetwork");
export async function networkStatus(){if(Capacitor.isNativePlatform())try{return await travelNetwork.status()}catch{}return {online:navigator.onLine!==false,wifi:false,metered:true,type:"unknown"};}
export async function automaticNetworkAllowed(){const prefs=readNetworkPrefs(localStorage);return !prefs.wifiOnly||allowsAutomatic(prefs,await networkStatus());}
export function measuredWakeTimes(){const archive=readSleepArchive(localStorage);return Object.entries(archive).sort(([a],[b])=>b.localeCompare(a)).slice(0,60).map(([day,sleepSegments])=>Date.parse(sleepBlocks({sleepSegments},day).find(b=>b.kind==="sleep")?.waketime)).filter(x=>Number.isFinite(x)&&x<=Date.now()).sort((a,b)=>a-b);}
async function syncUsageWidget(prefs){if(Capacitor.isNativePlatform())try{await travelNetwork.syncUsageWidget({device:prefs.scope==="device",wifi:prefs.showWifi!==false,mobile:prefs.showMobile!==false,tether:prefs.showTether===true,limit:prefs.limitMB||0,wakes:measuredWakeTimes()});}catch{}}
export async function initialiseNetworkPolicy(){
 const prefs=readNetworkPrefs(localStorage);if(Capacitor.isNativePlatform()){await travelNetwork.setPolicy({wifiOnly:prefs.wifiOnly});await syncUsageWidget(prefs);}
}
export async function saveNetworkPrefs(prefs){
 if(Capacitor.isNativePlatform()&&readNetworkPrefs(localStorage).wifiOnly!==prefs.wifiOnly)await travelNetwork.setPolicy({wifiOnly:prefs.wifiOnly});
 localStorage.setItem(NETWORK_PREF_KEY,JSON.stringify(prefs));window.dispatchEvent(new Event(NETWORK_EVENT));await syncUsageWidget(prefs);
}
export async function foregroundNetworkAllowed(host){
 if(await automaticNetworkAllowed())return true;
 if(Capacitor.isNativePlatform())try{return !!(await travelNetwork.allowed({host})).allowed}catch{}
 return false;
}
export async function confirmNetworkDownload(label,host="*"){
 if(await automaticNetworkAllowed())return true;
 const hosts=Array.isArray(host)?host:[host];
 if(!window.confirm(label+" using mobile or an unverified network? "+(hosts.includes("*")?"Foreground network requests":"Requests to "+hosts.join(", "))+" will be allowed for two minutes. Automatic background backups remain paused."))return false;
 if(Capacitor.isNativePlatform())try{for(const host of hosts)await travelNetwork.allowOnce({host});}catch{throw Error("Could not enable the temporary network allowance.");}
 return true;
}
export async function allowForegroundTemporarily(){return confirmNetworkDownload("Temporarily allow foreground online actions","*");}
export async function endForegroundAllowance(){if(Capacitor.isNativePlatform())await travelNetwork.revoke();}


export async function syncCurrencyWidget(snapshot){if(Capacitor.isNativePlatform())try{await travelNetwork.syncCurrencyWidget(snapshot)}catch{}}

export async function refreshUsageWakeTimes(){await syncUsageWidget(readNetworkPrefs(localStorage));}
if(typeof window!=="undefined")window.addEventListener("ft-measured-sleep-changed",()=>{refreshUsageWakeTimes().catch(()=>{})});

export async function syncWidgetTheme(snapshot){if(Capacitor.isNativePlatform())try{await travelNetwork.syncWidgetTheme(snapshot)}catch{}}
