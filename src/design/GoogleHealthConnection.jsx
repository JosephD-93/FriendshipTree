import React,{useState,useRef} from "react";
import {registerPlugin,CapacitorHttp} from "@capacitor/core";
import GoogleHealthHistory from "./GoogleHealthHistory.jsx";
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
 return <section style={{border:"1px solid currentColor",borderRadius:12,padding:12,marginBottom:16}}>
 <div style={{fontWeight:700}}>Google Health</div>
 <div style={{fontSize:12,opacity:.75,margin:"6px 0"}}>{verified?"Last verified: "+new Date(verified).toLocaleString():"Not connected"} · Read-only</div>
 <button disabled={busy} onClick={connect} style={{borderRadius:8,padding:"8px 12px",color:"inherit",background:"transparent",border:"1px solid currentColor"}}>{busy?"Connecting…":verified?"Verify connection":"Connect Google Health"}</button>
 {verified&&<button disabled={busy} onClick={()=>{disconnectGoogleHealth();setVerified("");setStatus("Local connection cleared. To revoke Google consent, use your Google Account permissions.");}} style={{marginLeft:8,color:"inherit",background:"transparent",border:0}}>Disconnect locally</button>}
 {status&&<div role="status" style={{fontSize:12,marginTop:8}}>{status}</div>}
 {verified&&<GoogleHealthHistory/>}
 </section>;
}
