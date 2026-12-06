import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {getPlaces,readArray,writeLocations,VISITS_KEY,LOCATION_EVENT,mergeImports,importVisits} from "./locationHistory.js";
import {visitRule} from "./activityDetection.js";
const native=registerPlugin("LocationRecorder");
export const isLocationRecorderAvailable=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("LocationRecorder");
// Capture one-minute stays as evidence even when the current task rule is longer; later tuning can reuse them.
const known=()=>getPlaces(localStorage).filter(p=>p.status==="recognised"&&visitRule(p).enabled&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)).map(p=>({id:p.id,name:p.name,lat:p.lat,lng:p.lng,radius:Math.max(25,Math.min(500,Number(p.radius)||75)),minMinutes:1}));
export async function startLocationRecorder(){if(!isLocationRecorderAvailable())throw Error("Location recording requires the updated Android app.");await native.start({places:known()});}
export async function stopLocationRecorder(){await native.stop();await collectLocationVisits();}
export async function recorderStatus(){return isLocationRecorderAvailable()?await native.status():{running:false,enabled:false,permission:false};}
export async function recorderRunning(){return (await recorderStatus()).running;}
let restoring=false;
export async function restoreLocationRecorder(){if(restoring||!isLocationRecorderAvailable()||document.visibilityState==="hidden")return;restoring=true;try{const status=await recorderStatus();if(status.enabled&&!status.running&&status.permission&&known().length)await native.restore({places:known()});}finally{restoring=false}}
let collecting=false;
export async function collectLocationVisits(){
 if(!isLocationRecorderAvailable()||collecting)return;
 collecting=true;
 try{
  const {visits=[]}=await native.pending();if(!visits.length)return;
  const records=visits.flatMap(v=>importVisits([{startTime:new Date(v.startMs).toISOString(),endTime:new Date(v.endMs).toISOString(),visit:{topCandidate:{placeId:v.placeId,name:v.label}}}]).map(r=>({...r,source:"device-location"})));
  if(records.length)writeLocations(VISITS_KEY,mergeImports(readArray(localStorage,VISITS_KEY),records));
  await native.acknowledge({ids:visits.map(v=>v.id)});
 }finally{collecting=false}
}
let installed=false;
export function installLocationRecorder(){
 if(installed||!isLocationRecorderAvailable())return;installed=true;
 const drain=()=>{if(document.visibilityState!=="hidden")collectLocationVisits().catch(console.warn)};
 const configure=()=>native.configure({places:known()}).catch(console.warn);
 window.addEventListener(LOCATION_EVENT,configure);
 document.addEventListener("visibilitychange",drain);
 App.addListener("appStateChange",state=>{if(state.isActive){configure();drain();restoreLocationRecorder().catch(console.warn)}}).catch(console.warn);
 setInterval(drain,30_000);configure();drain();restoreLocationRecorder().catch(console.warn);
}
