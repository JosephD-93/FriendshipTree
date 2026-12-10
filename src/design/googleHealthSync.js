import {registerPlugin,CapacitorHttp} from "@capacitor/core";
import {readGoogleHealthRange,mergeGoogleHistory,shiftDay} from "./googleHealth.js";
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
let running=false;
export async function syncGoogleHealth(day,days=1,{interactive=true}={}){
 if(running)throw Error("Google Health is already syncing");
 if(!localStorage.getItem(VERIFIED_KEY))throw Error("Connect Google Health in settings first.");
 if(![1,7,30,90].includes(days))throw Error("Unsupported history period");
 running=true;
 try{
  let {accessToken:token}=await auth.authorizeHealth({interactive});
  if(!token)throw Error("Google Health did not return an access token");
  const run=async()=>{
   const response=await CapacitorHttp.get({url:"https://health.googleapis.com/v4/users/me/identity",headers:{Authorization:"Bearer "+token,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});
   if(response.status!==200)throw Object.assign(Error("Google Health identity request failed ("+response.status+")"),{status:response.status});
   const body=typeof response.data==="string"?JSON.parse(response.data):response.data;
   const id=body?.healthUserId;
   if(!id)throw Error("Google Health identity missing");
   const prior=localStorage.getItem(ACCOUNT_KEY);
   if(prior&&prior!==String(id))throw Error("Google Health account changed. Disconnect locally and verify the intended account before importing.");
   const data=await readGoogleHealthRange(CapacitorHttp,token,shiftDay(day,1-days),shiftDay(day,1));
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
