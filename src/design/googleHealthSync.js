import {automaticNetworkAllowed,confirmNetworkDownload,foregroundNetworkAllowed} from "./travelNetwork.js";
import {registerPlugin,CapacitorHttp} from "@capacitor/core";
import {readGoogleHealthRange,mergeGoogleHistory,shiftDay} from "./googleHealth.js";
import {readGoogleSwimDay,readGoogleSwimRange,mergeGoogleSwims} from "./googleSwim.js";
const auth=registerPlugin("GoogleDriveAuthorization");
export const VERIFIED_KEY="friendshiptree.googleHealth.lastVerified";
const CACHE_KEY="friendshiptree.googleHealth.history.v1", ACCOUNT_KEY="friendshiptree.googleHealth.account.v1";
export const GOOGLE_RECEIPT_KEY="friendshiptree.googleHealth.lastRead";
export const HEALTH_EVENT="ft-google-health-updated";
export function readGoogleHistory(){try{return JSON.parse(localStorage.getItem(CACHE_KEY)||"{}")||{};}catch{return {};}}
export function disconnectGoogleHealth(){
 localStorage.removeItem(VERIFIED_KEY);localStorage.removeItem(CACHE_KEY);localStorage.removeItem(ACCOUNT_KEY);localStorage.removeItem(GOOGLE_RECEIPT_KEY);
 window.dispatchEvent(new Event(HEALTH_EVENT));
}
const healthHost="health.googleapis.com";
const guardedHttp={get:async options=>{if(!await foregroundNetworkAllowed(healthHost))throw Error("Google Health network access paused until Wi-Fi");return CapacitorHttp.get(options)}};
async function healthPermission(interactive){if(interactive){if(!await confirmNetworkDownload("Refresh Google Health",healthHost))throw Error("Network request cancelled");}else if(!await automaticNetworkAllowed())throw Error("Google Health automatic updates paused until Wi-Fi");}
let running=false;
export async function syncGoogleHealth(day,days=1,{interactive=true}={}){
 await healthPermission(interactive);
 if(running)throw Error("Google Health is already syncing");
 if(!localStorage.getItem(VERIFIED_KEY))throw Error("Connect Google Health in settings first.");
 if(![1,7,30,90].includes(days))throw Error("Unsupported history period");
 running=true;
 try{
  let {accessToken:token}=await auth.authorizeHealth({interactive});
  if(!token)throw Error("Google Health did not return an access token");
  const run=async()=>{
   const response=await guardedHttp.get({url:"https://health.googleapis.com/v4/users/me/identity",headers:{Authorization:"Bearer "+token,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});
   if(response.status!==200)throw Object.assign(Error("Google Health identity request failed ("+response.status+")"),{status:response.status});
   const body=typeof response.data==="string"?JSON.parse(response.data):response.data;
   const id=body?.healthUserId;
   if(!id)throw Error("Google Health identity missing");
   const prior=localStorage.getItem(ACCOUNT_KEY);
   if(prior&&prior!==String(id))throw Error("Google Health account changed. Disconnect locally and verify the intended account before importing.");
   const data=await readGoogleHealthRange(guardedHttp,token,shiftDay(day,1-days),shiftDay(day,1));
   if(!localStorage.getItem(VERIFIED_KEY))throw Error("Google Health disconnected during sync");
   localStorage.setItem(ACCOUNT_KEY,String(id));
   localStorage.setItem(CACHE_KEY,JSON.stringify(mergeGoogleHistory(readGoogleHistory(),data.days)));
   localStorage.setItem(GOOGLE_RECEIPT_KEY,JSON.stringify({at:Date.now(),complete:Object.keys(data.failed).length===0&&Object.values(data.days).some(row=>row.sleep?.sessionCount||Object.values(row).some(Number.isFinite))}));
   window.dispatchEvent(new Event(HEALTH_EVENT));
   return data;
  };
  try{return await run();}catch(e){
   if(e.status!==401)throw e;
   await auth.clearHealthToken({token});
   ({accessToken:token}=await auth.authorizeHealth({interactive}));
   if(!token)throw Error("Google Health token renewal failed");
   return await run();
  }
 }finally{running=false;}
}

// Private, on-demand intraday read. Never put raw samples or labels in the shared health cache.
export async function readPrivateHeart(day){await healthPermission(true);if(!localStorage.getItem(VERIFIED_KEY))throw Error("Connect Google Health first.");const {accessToken:token}=await auth.authorizeHealth({interactive:true});if(!token)throw Error("Google Health permission unavailable");const from=new Date(day+"T00:00:00"),to=new Date(from);to.setDate(to.getDate()+1);if(!Number.isFinite(+from)||+from>=Date.now())throw Error("Choose a past or current day");const identity=await guardedHttp.get({url:"https://health.googleapis.com/v4/users/me/identity",headers:{Authorization:"Bearer "+token},connectTimeout:15000,readTimeout:20000});const info=typeof identity.data==="string"?JSON.parse(identity.data):identity.data;const id=info?.healthUserId;if(identity.status!==200||!id)throw Error("Google Health identity unavailable");const previous=localStorage.getItem(ACCOUNT_KEY);if(previous&&previous!==String(id))throw Error("Google Health account changed");const all=[],seen=new Set();let pageToken;do{const params={filter:'heart_rate.sample_time.physical_time >= "'+new Date(+from-15*60000).toISOString()+'" AND heart_rate.sample_time.physical_time < "'+new Date(Math.min(+to,Date.now())).toISOString()+'"',pageSize:"1000"};if(pageToken)params.pageToken=pageToken;const r=await guardedHttp.get({url:"https://health.googleapis.com/v4/users/me/dataTypes/heart-rate/dataPoints:reconcile",params,headers:{Authorization:"Bearer "+token,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});if(r.status!==200)throw Error("Intraday heart rate unavailable ("+r.status+"). Check Google Health permissions.");const b=typeof r.data==="string"?JSON.parse(r.data):r.data;if(!b||b.error||b.dataPoints&&!Array.isArray(b.dataPoints))throw Error("Invalid heart-rate response");all.push(...(b.dataPoints||[]));pageToken=b.nextPageToken;if(pageToken){if(seen.has(pageToken)||seen.size>=150)throw Error("Incomplete heart-rate history");seen.add(pageToken);}}while(pageToken);return {points:all,source:"google:"+id};}

// Live, scoped read on opening a swim (silent) or explicitly refreshing it.
// Reuse the verified Google identity and existing account-aware health-history sync.
let swimRunning=false;
export async function syncGoogleSwim(day,{interactive=false,historyDays=1}={}){
 await healthPermission(interactive);
 if(!localStorage.getItem(VERIFIED_KEY))throw Error("Connect Google Health in settings first.");
 if(![1,30].includes(historyDays))throw Error("Unsupported swim history period");
 if(swimRunning)throw Error("Swimming data is already refreshing.");
 swimRunning=true;
 try{
  let {accessToken:token}=await auth.authorizeSwim({interactive});
  if(!token)throw Error("Google Health swimming permission unavailable");
  const run=async()=>{
   const response=await guardedHttp.get({url:"https://health.googleapis.com/v4/users/me/identity",headers:{Authorization:"Bearer "+token,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});
   if(response.status!==200)throw Object.assign(Error("Google Health identity request failed ("+response.status+")"),{status:response.status});
   const body=typeof response.data==="string"?JSON.parse(response.data):response.data,id=body?.healthUserId;
   if(!id)throw Error("Google Health identity missing");
   const prior=localStorage.getItem(ACCOUNT_KEY);
   if(prior&&prior!==String(id))throw Error("Google Health account changed. Verify the intended account first.");
   const result=historyDays===1?await readGoogleSwimDay(guardedHttp,token,day):await readGoogleSwimRange(guardedHttp,token,shiftDay(day,-29),shiftDay(day,1));
   if(!localStorage.getItem(VERIFIED_KEY))throw Error("Google Health disconnected during refresh");
   const current=localStorage.getItem(ACCOUNT_KEY);if(current&&current!==String(id))throw Error("Google Health account changed during refresh");
   const old=readGoogleHistory(),next={...old};for(const [date,swims] of Object.entries(result.days||{[day]:result.swims})){if(!swims.length)continue;next[date]={...old[date],swims:mergeGoogleSwims(old[date]?.swims||[],swims)};}
   localStorage.setItem(ACCOUNT_KEY,String(id));
   localStorage.setItem(CACHE_KEY,JSON.stringify(next));
   window.dispatchEvent(new Event(HEALTH_EVENT));
   return result;
  };
  try{return await run()}catch(e){if(e.status!==401)throw e;await auth.clearHealthToken({token});({accessToken:token}=await auth.authorizeSwim({interactive}));if(!token)throw Error("Google Health token renewal failed");return await run();}
 }finally{swimRunning=false;}
}
