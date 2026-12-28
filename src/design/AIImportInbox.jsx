import {automaticNetworkAllowed,confirmNetworkDownload} from "./travelNetwork.js";
import React,{useState,useEffect,useRef} from "react";
import {Inbox,RefreshCw,Trash2,Settings,CheckCircle,LockKeyhole,LogOut} from "lucide-react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {parseMixedImport} from "./mixedImportModel.js";
import {generateInboxKey,inboxKeyHash} from "./inboxKeySetup.js";
import {inboxOrigin,cleanInboxItems,validMessageId,mayAutoArchive} from "./aiInboxModel.js";
const native=registerPlugin("InboxCredentials");
const secure=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("InboxCredentials");
// Only runtime memory in JS. Android encrypted file is excluded from backups and sync.
let session={url:"",key:"",remember:false};
async function request(url,key,path,method="GET"){
 if(!key||key.length>256)throw Error("Enter your private inbox access key.");
 const res=await fetch(inboxOrigin(url)+path,{method,headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error("Inbox request failed ("+res.status+"). Check connection settings.");
 return res.json();
}
// Check bridge configuration without contacting or charging the provider.
export async function requestFlightProviderStatus(){
 let s=session;
 if(!s.key&&secure()){const saved=await native.load();if(saved.configured)s={url:inboxOrigin(saved.url),key:saved.key,remember:true};}
 if(!s.url||!s.key)throw Error("Connect your AI import inbox first.");
 if(!await confirmNetworkDownload("Contact flight bridge",new URL(inboxOrigin(s.url)).hostname))throw Error("Network request cancelled.");
 const res=await fetch(inboxOrigin(s.url)+"/inbox/flight-provider",{headers:{Authorization:"Bearer "+s.key},cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error(res.status===404?"Update the private bridge before testing flight setup.":res.status===401?"Check your private inbox connection.":"Flight setup check failed.");
 const result=await res.json();
 if(result?.provider!=="FlightAware"||typeof result.configured!=="boolean")throw Error("Unexpected bridge response.");
 return result;
}
// Reuse existing private inbox authentication without exposing the provider key.
export async function requestFlightLookup(query){
 let s=session;
 if(!s.key&&secure()){const saved=await native.load();if(saved.configured)s={url:inboxOrigin(saved.url),key:saved.key,remember:true};}
 if(!s.url||!s.key)throw Error("Connect your AI import inbox first.");
 if(!await confirmNetworkDownload("Contact flight bridge",new URL(inboxOrigin(s.url)).hostname))throw Error("Network request cancelled.");
 const res=await fetch(inboxOrigin(s.url)+"/inbox/flight-lookup",{method:"POST",headers:{Authorization:"Bearer "+s.key,"Content-Type":"application/json"},body:JSON.stringify(query),cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(20000)});
 const result=await res.json().catch(()=>null);
 if(!res.ok)throw Error(res.status===503?"Flight provider is not configured on your server.":res.status===404?"Update the private bridge before using flight lookup.":result?.error||"Flight lookup unavailable.");
 return result;
}
export default function AIImportInbox({palette:p,onLoad,standalone=false,archiveReady=null,approvedId=null,approvedRaw="",onArchived,onReset}){
 const [url,setUrl]=useState(session.url),[key,setKey]=useState(session.key),[remember,setRemember]=useState(session.remember),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[connected,setConnected]=useState(false),[config,setConfig]=useState(!session.url||!session.key),[setup,setSetup]=useState(false),[hash,setHash]=useState(""),[reveal,setReveal]=useState(false),[copied,setCopied]=useState(""),[restoring,setRestoring]=useState(true),[saved,setSaved]=useState(session.remember),[autoTick,setAutoTick]=useState(0);
 const locked=useRef(false),live=useRef(true),attempted=useRef(null),latest=useRef(null);
 latest.current={url,key,connected,config,approvedId,approvedRaw,archiveReady,onArchived};
 const run=async work=>{if(locked.current||!live.current)return;locked.current=true;setBusy(true);setError("");try{await work()}catch(e){if(live.current)setError(e.message||"Inbox operation failed.");}finally{locked.current=false;if(live.current)setBusy(false)}};
 const fetchList=async(u,k)=>cleanInboxItems((await request(u,k,"/inbox")).items);
 const applyList=(u,k,list)=>{if(!live.current)return;setItems(list);setConnected(true);};
 const disconnect=()=>run(async()=>{
  if(secure())await native.clear();
  session={url:"",key:"",remember:false};onReset?.();setConnected(false);setConfig(true);setSaved(false);setRemember(false);setUrl("");setKey("");setItems([]);setHash("");setReveal(false);setCopied("");setSetup(false);setNotice("Disconnected. Saved credentials cleared.");
 });
 const connect=()=>run(async()=>{
  const u=inboxOrigin(url),k=key.trim();let list;
  if(!await confirmNetworkDownload("Connect AI inbox",new URL(u).hostname))return;
  try{list=await fetchList(u,k)}catch(e){setConnected(false);throw e;}
  // Never replace saved credentials with a key that has not authenticated successfully.
  if(secure()){
   if(remember)await native.save({url:u,key:k});else await native.clear();
  }
  if(session.url!==u||session.key!==k)onReset?.();session={url:u,key:k,remember:secure()&&remember};setSaved(session.remember);setUrl(u);setKey(k);setConfig(false);setNotice("");applyList(u,k,list);
 });
 const refresh=(automatic=false)=>run(async()=>{
  if(automatic===true&&!await automaticNetworkAllowed()){setNotice("Automatic refresh paused until Wi-Fi.");return;}
  const current=latest.current;if(current.config)return;
  if(automatic!==true&&!await confirmNetworkDownload("Refresh AI inbox",new URL(inboxOrigin(current.url)).hostname))return;
  try{applyList(current.url,current.key,await fetchList(current.url,current.key));setNotice("");setAutoTick(v=>v+1);}catch(e){setConnected(false);throw e;}
 });
 // Restore only when this inbox opens. No background polling or credential sync.
 useEffect(()=>{
  live.current=true;let active=true;
  (async()=>{
   try{
    let s=session;
    if(!s.key&&secure()){const found=await native.load();if(found.configured)s={url:inboxOrigin(found.url),key:found.key,remember:true};}
    if(!active)return;
    if(s.url&&s.key){session=s;setUrl(s.url);setKey(s.key);setRemember(s.remember);setSaved(s.remember);setConfig(false);
     try{if(await automaticNetworkAllowed()){const list=await fetchList(s.url,s.key);if(active)applyList(s.url,s.key,list);}else if(active)setNotice("Automatic refresh paused until Wi-Fi. Tap refresh to check now.");}catch(e){if(active){setError(e.message);setConfig(true);}}}
   }catch(e){if(active){setError(e.message);setConfig(true);}}
   finally{if(active)setRestoring(false);}
  })();
  return()=>{active=false;live.current=false;};
 },[]);
 useEffect(()=>{
  if(config||restoring||!url||!key)return;
  let removed=false,listener;const tick=()=>{if(document.visibilityState==="visible")refresh(true);};
  const timer=setInterval(tick,60000);window.addEventListener("focus",tick);document.addEventListener("visibilitychange",tick);
  if(Capacitor.isNativePlatform())App.addListener("appStateChange",s=>{if(s.isActive)tick()}).then(h=>{if(removed)h.remove();else listener=h}).catch(()=>{});
  return()=>{removed=true;clearInterval(timer);window.removeEventListener("focus",tick);document.removeEventListener("visibilitychange",tick);listener?.remove();};
 },[connected,config,restoring,url,key]);
 const generate=()=>run(async()=>{if(key&&!window.confirm("Generate a new key in this window? The server and saved connection are unchanged until you reconnect."))return;const generated=await generateInboxKey();onReset?.();setKey(generated.key);setHash(generated.hash);setConnected(false);setItems([]);setReveal(false);setCopied("");setSetup(true);});
 const calculateHash=()=>run(async()=>{setHash(await inboxKeyHash(key));setCopied("");setSetup(true);});
 const copy=async(value,label)=>{try{await navigator.clipboard.writeText(value);setCopied(label+" copied. "+(label==="Private key"?"Save it in your password manager only.":"Paste it in Cloudflare."));}catch{setError("Clipboard unavailable. Select and copy the value manually.");}};
 const load=id=>run(async()=>{if(!validMessageId(id))throw Error("Invalid message identifier.");if(!await confirmNetworkDownload("Review AI import",new URL(inboxOrigin(url)).hostname))return;const result=await request(url,key,"/inbox/"+id);parseMixedImport(result.payload);onLoad(result.payload,id);});
 const archive=id=>run(async()=>{if(!validMessageId(id)||!window.confirm("Remove this pending message from the server? This does not import or delete any saved app records."))return;if(!await confirmNetworkDownload("Archive AI import",new URL(inboxOrigin(url)).hostname))return;await request(url,key,"/inbox/"+id+"/archive","POST");setItems(v=>v.filter(i=>i.id!==id));onArchived?.(id);});
 // Archive only an explicitly approved message, and only after rereading exact persisted local records.
 // On failure keep it pending; retry after a successful list refresh, never retry in a tight loop.
 useEffect(()=>{
  if(restoring||busy||!connected||config||!archiveReady||archiveReady!==approvedId||!items.some(i=>i.id===approvedId))return;
  const marker=approvedId+":"+autoTick;
  if(attempted.current===marker)return;
  if(!mayAutoArchive({id:archiveReady,approvedId,raw:approvedRaw,storage:localStorage}))return;
  attempted.current=marker;
  run(async()=>{
   if(!await automaticNetworkAllowed())return;
   const state=latest.current;
   if(state.approvedId!==approvedId||state.approvedRaw!==approvedRaw||!state.connected||state.config)return;
   if(!mayAutoArchive({id:archiveReady,approvedId,raw:approvedRaw,storage:localStorage}))return;
   await request(state.url,state.key,"/inbox/"+approvedId+"/archive","POST");
   if(live.current){setItems(v=>v.filter(i=>i.id!==approvedId));setNotice("Imported and archived successfully.");state.onArchived?.(approvedId);}
  });
 },[restoring,busy,connected,config,archiveReady,approvedId,approvedRaw,items,autoTick]);
 const edit=()=>{setConfig(v=>!v);setNotice("");};
 return <section style={{border:"1px solid "+p.grid,borderRadius:10,padding:10,display:"grid",gap:8}}>
 <div style={{display:"flex",alignItems:"center",gap:8}}>{!standalone&&<><Inbox size={20}/><strong>AI import inbox</strong></>}<small style={{flex:1,color:p.muted}}>{items.length?items.length+" pending":""}</small><button type="button" title="Refresh inbox" aria-label="Refresh inbox" style={{width:36,height:36,padding:4,display:"grid",placeItems:"center"}} disabled={busy||!url||!key||config||restoring} onClick={()=>refresh()}><RefreshCw size={17}/></button><button type="button" title="Connection settings" aria-label="Connection settings" style={{width:36,height:36,padding:4,display:"grid",placeItems:"center"}} disabled={busy||restoring} onClick={edit}><Settings size={18}/></button></div>
 {connected&&<small style={{color:"#45bd65",display:"flex",alignItems:"center",gap:5}}><CheckCircle size={15}/> Connected · {items.length?items.length+" pending message(s)":"No pending imports"}</small>}
 {saved&&<small style={{color:p.muted,display:"flex",gap:5,alignItems:"center"}}><LockKeyhole size={13}/> Remembered on this Android device</small>}
 {restoring?<small role="status">Restoring inbox connection…</small>:<>
 {config&&<><small>Incoming records require your approval. Remembering the connection encrypts it using Android Keystore. It is not included in app backups or synced to other devices.</small>
 <label>Server origin<input type="url" autoComplete="off" value={url} disabled={busy} onChange={e=>{onReset?.();setUrl(e.target.value);setItems([]);setConnected(false)}} placeholder="https://your-server.example" style={{width:"100%"}}/></label>
 <label>Private inbox access key<input type="password" autoComplete="off" value={key} disabled={busy} onChange={e=>{onReset?.();setKey(e.target.value);setItems([]);setConnected(false);setHash("");setCopied("");setReveal(false)}} style={{width:"100%"}}/></label>
 {secure()&&<label><input type="checkbox" checked={remember} disabled={busy} onChange={e=>setRemember(e.target.checked)}/> Remember securely on this device</label>}
 {!secure()&&<small>Secure storage is unavailable in this version or browser. The key stays in memory only.</small>}
 <button type="button" disabled={busy||!url||!key} onClick={connect}><CheckCircle size={16}/> Connect</button>
 <button type="button" onClick={()=>setSetup(v=>!v)} aria-expanded={setup}>Set up private inbox key</button>
 {setup&&<div style={{border:"1px solid "+p.grid,borderRadius:8,padding:8,display:"grid",gap:8}}><small>Generate a secure key on this device. Save the private key in your password manager; only its SHA-256 hash goes into Cloudflare. Nothing is sent during generation.</small>
 <button type="button" disabled={busy} onClick={generate}>Generate private key</button>
 {key&&<><button type="button" disabled={busy} onClick={calculateHash}>Calculate SHA-256 hash of current key</button><label>Private key <button type="button" onClick={()=>setReveal(v=>!v)}>{reveal?"Hide":"Reveal"}</button><input readOnly type={reveal?"text":"password"} autoComplete="off" value={key} style={{width:"100%"}}/></label><button type="button" onClick={()=>copy(key,"Private key")}>Copy private key</button></>}
 {hash&&<><label>INBOX_KEY_SHA256<input readOnly value={hash} style={{width:"100%"}}/></label><button type="button" onClick={()=>copy(hash,"SHA-256 hash")}>Copy SHA-256 hash</button></>}{copied&&<small role="status">{copied}</small>}</div>}</>}
 {config&&(session.key||saved)&&<button type="button" disabled={busy} onClick={()=>{if(window.confirm("Disconnect and clear saved inbox credentials?"))disconnect()}}><LogOut size={16}/> Disconnect</button>}
 {!config&&items.map(i=><div key={i.id} style={{border:"1px solid "+p.grid,borderRadius:8,padding:8,display:"grid",gap:6}}><div style={{display:"flex",alignItems:"center",gap:6}}><button type="button" disabled={busy||!connected} onClick={()=>load(i.id)} style={{flex:1,minWidth:0,display:"grid",gap:3,textAlign:"left",padding:6}}><strong style={{fontSize:14}}>{i.count} record{i.count===1?"":"s"}{archiveReady===i.id?" · Imported":""}</strong><small style={{fontSize:11,color:p.muted}}>{new Date(i.created).toLocaleString()}</small></button><button type="button" title={archiveReady===i.id?"Archive imported":"Archive pending import"} disabled={busy||!connected} onClick={()=>archive(i.id)} aria-label="Archive pending import" style={{width:36,height:36,padding:4,display:"grid",placeItems:"center"}}><Trash2 size={16}/></button></div></div>)}
 {notice&&<small role="status">{notice}</small>}{error&&<small role="alert">{error}</small>}{busy&&<small role="status">Contacting inbox…</small>}
 </>}
 </section>;
}
