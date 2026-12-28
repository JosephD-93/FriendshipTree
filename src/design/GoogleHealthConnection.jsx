import {confirmNetworkDownload} from "./travelNetwork.js";
import React,{useState,useRef} from "react";
import {registerPlugin,CapacitorHttp} from "@capacitor/core";
import GoogleHealthHistory from "./GoogleHealthHistory.jsx";
import StateOfMind from "./StateOfMind.jsx";
import BodyComposition from "./BodyComposition.jsx";
import PrivateActivities from "./PrivateActivities.jsx";
import {disconnectGoogleHealth} from "./googleHealthSync.js";
const auth=registerPlugin("GoogleDriveAuthorization");
const key="friendshiptree.googleHealth.lastVerified";
export default function GoogleHealthConnection(){
 const [verified,setVerified]=useState(()=>localStorage.getItem(key)||"");
 const [status,setStatus]=useState("");
 const [busy,setBusy]=useState(false);
 const lock=useRef(false);
 async function connect(){
  if(lock.current)return;
  if(!await confirmNetworkDownload("Connect Google Health","health.googleapis.com"))return;
  lock.current=true;setBusy(true);setStatus("");
  try{
   const {accessToken}=await auth.authorizeHealth();
   if(!accessToken)throw new Error("No access token returned.");
   const response=await CapacitorHttp.get({url:"https://health.googleapis.com/v4/users/me/identity",headers:{Authorization:"Bearer "+accessToken,Accept:"application/json"},connectTimeout:15000,readTimeout:20000});
   const body=typeof response.data==="string"?JSON.parse(response.data):response.data;
   if(response.status!==200){
    const reason=body?.error?.details?.find(d=>d.reason)?.reason;
    throw new Error(reason==="ACCOUNT_NOT_LINKED"?"Open Google Health and sign in with the same Google account first.":"Google Health verification failed ("+response.status+(reason?": "+reason:"")+"). Check API and OAuth permissions.");
   }
   if(!body?.healthUserId)throw new Error("Google Health identity was not returned.");
   const now=new Date().toISOString();localStorage.setItem(key,now);setVerified(now);setStatus("Account verified.");
  }catch(e){localStorage.removeItem(key);setVerified("");setStatus(e?.message||"Google Health connection failed.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <><BodyComposition/><StateOfMind/><div className="ft-pa-footer"><PrivateActivities icon/></div><section className="ft-gh-connection">
 <strong>Google Health</strong>
 <small>{verified?"Last verified: "+new Date(verified).toLocaleString():"Not connected"} · Read-only</small>
 <div className="ft-gh-connection-actions"><button type="button" disabled={busy} onClick={connect}>{busy?"Connecting…":verified?"Verify connection":"Connect Google Health"}</button>
 {verified&&<button type="button" disabled={busy} onClick={()=>{disconnectGoogleHealth();setVerified("");setStatus("Local connection cleared. To revoke Google consent, use your Google Account permissions.");}}>Disconnect locally</button>}</div>
 {status&&<div role="status" style={{fontSize:12,marginTop:8}}>{status}</div>}
 {verified&&<GoogleHealthHistory/>}
 </section></>;
}
