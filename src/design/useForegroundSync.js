import {beginCoordinatedSync,coordinatedRequest} from "../services/cloudSyncSession.js";
import {useEffect,useRef,useState} from "react";
import {exchangeLocations,locationSyncEnabled} from "../services/locationDriveSync.js";
import {exchangeStack,getStackSyncStatus} from "../services/stackDriveSync.js";
import {exchangeDetails,getDetailSyncStatus} from "../services/detailDriveSync.js";
const flag=id=>"friendshiptree_foreground_sync_v1:"+id;
export function useForegroundSync({account,settingsOpen,changeKey,makeArgs,canRun}){
  const id=account?.permissionId;
  const [revision,setRevision]=useState(0),[status,setStatus]=useState({kind:"idle",message:""}),[busy,setBusy]=useState(false);
  const latest=useRef(null),running=useRef(false),paused=useRef(null);
  let stack=null,details=null,enabled=false;
  try{if(id){stack=getStackSyncStatus(localStorage,id);details=getDetailSyncStatus(localStorage,id);enabled=localStorage.getItem(flag(id))==="1";}}catch{}
  const ready=!!stack?.joined&&!!details?.joined;
  latest.current={id,enabled,ready,settingsOpen,makeArgs,canRun};
  const run=async(mode="all",automatic=false,existingSession=null)=>{
    const l=latest.current;
    if(!l?.id||running.current||!l.canRun(automatic))return {ok:false,message:"Data sync is unavailable or already running."};
    if(automatic&&(!l.enabled||!l.ready||l.settingsOpen||document.hidden||navigator.onLine===false||paused.current===l.id))return;
    const accountId=l.id;
    if(!automatic)paused.current=null;
    running.current=true;setBusy(true);setStatus({kind:"syncing",message:"Synchronising…"});
    const update=message=>{if(latest.current.id===accountId)setStatus({kind:"syncing",message});};
    let ownSession=null;
    try{
      const args=l.makeArgs(automatic);
      if(!existingSession&&l.ready&&mode==="all")ownSession=await beginCoordinatedSync({request:args.request,storage:localStorage,account:accountId,automatic,progress:update});
      const session=existingSession||ownSession,base={request:session?coordinatedRequest(args.request,session):args.request,account:accountId,storage:localStorage,progress:update};
      let stackResult=null,detailResult=null,locationResult=null;
      if(mode==="all")stackResult=await exchangeStack({...base,mode:"sync",getCurrent:args.getCurrent,getNodes:args.getNodes,apply:args.applyStack});
      if(mode==="initial"||latest.current.ready)detailResult=await exchangeDetails({...base,getNodes:args.getNodes,apply:args.applyDetails,automatic,
        confirmInitial:async(plan,nodes)=>{
          const rows=plan.patches.map(p=>{const [id,field]=p.key.split(":");return (nodes.find(n=>n.id===id)?.label||id)+" — "+field+": "+(p.previous??"(unset)")+" → "+p.value;});
          // A deliberate review before adopting shared values, not silent initial overwrite.
          if(rows.length>40)throw Error("More than 40 initial field differences. Keep both versions; initial linking paused for a dedicated review.");
          return window.confirm("Initial details sync\nPublish "+plan.changes.length+" unshared fields; adopt "+plan.patches.length+" shared fields.\n"+rows.join("\n")+"\nConfirm to keep the shared values for the listed fields.");
        }});
      if(automatic&&mode==="all"&&locationSyncEnabled(localStorage,accountId))locationResult=await exchangeLocations({...base,automatic:true,bulk:false});
      if(latest.current.id!==accountId)return {ok:false,message:"Google account changed."};
      if(detailResult?.cancelled)setStatus({kind:"idle",message:"Initial review cancelled; no details changed."});
      else setStatus({kind:"synced",message:"Stack "+(stackResult?stackResult.sent+" sent, "+stackResult.received+" received":"unchanged")+"; details "+(detailResult?detailResult.sent+" sent, "+detailResult.received+" received":"not linked")+".",at:new Date().toISOString()});
      return {ok:!detailResult?.cancelled,stackResult,detailResult,locationResult,message:detailResult?.cancelled?"Initial review cancelled.":"Data exchange complete."};
    }catch(e){
      if(latest.current.id===accountId){
        const message=e?.message||String(e);
        // Local activity may interrupt the exchange; leave it retryable.
        const retry=/local .*changed|another sync is running|another device is synchronising|shared sync ticket|retry when finished|offline|failed to fetch|network/i.test(message);
        if(!retry)paused.current=accountId;
        setStatus({kind:retry?"idle":"paused",message});
      }
      return {ok:false,message:e?.message||String(e)};
    }finally{try{await ownSession?.release();}finally{running.current=false;setBusy(false);setRevision(v=>v+1);}}
  };
  const runRef=useRef(run);runRef.current=run;
  useEffect(()=>{paused.current=null;setStatus({kind:"idle",message:""});},[id]);
  useEffect(()=>{
    if(!id||!enabled||!ready||settingsOpen)return;
    let active=true,timer=null,inFlight=false,delay=60000;const schedule=ms=>{clearTimeout(timer);if(active&&!document.hidden&&navigator.onLine!==false)timer=setTimeout(check,ms)};const check=async()=>{if(!active||inFlight||document.hidden||navigator.onLine===false)return;inFlight=true;try{const result=await runRef.current("all",true);if(!active)return;const changed=result?.ok&&[result.stackResult,result.detailResult,result.locationResult].some(r=>(r?.sent||0)+(r?.received||0)>0);delay=changed?60000:Math.min(15*60000,Math.max(60000,delay*2));}finally{inFlight=false;schedule(delay)}};const resume=()=>{if(document.hidden)clearTimeout(timer);else if(!inFlight)schedule(3000)};schedule(3000);document.addEventListener("visibilitychange",resume);window.addEventListener("online",resume);return()=>{active=false;clearTimeout(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume)};
  },[id,enabled,ready,settingsOpen]);
  useEffect(()=>{if(!id||!enabled||!ready||settingsOpen)return;const timer=setTimeout(()=>void runRef.current("all",true),10000);return()=>clearTimeout(timer);},[id,enabled,ready,settingsOpen,changeKey]);
  const toggle=()=>{
    if(!id||!ready||busy)return;
    if(!enabled&&!window.confirm("Enable foreground Stack and personal-detail sync on this device? Changes to shared fields can apply automatically. Missing people and connections still use manual exchange."))return;
    localStorage.setItem(flag(id),enabled?"0":"1");paused.current=null;setStatus({kind:"idle",message:enabled?"Automatic sync disabled.":"Automatic sync enabled; close Settings to start. Linked location assignments also sync after location sharing is enabled."});setRevision(v=>v+1);
  };
  return {enabled,ready,busy,status,stackLinked:!!stack?.joined,detailLinked:!!details?.joined,lastSync:details?.lastSync||stack?.lastSync,run,toggle};
}
