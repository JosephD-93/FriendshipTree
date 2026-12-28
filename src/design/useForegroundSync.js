import {automaticNetworkAllowed,confirmNetworkDownload} from "./travelNetwork.js";
import {exchangeRecordGroup} from "../services/recordDriveSync.js";
import {GROUP_COLLECTIONS} from "../services/recordExchangeCore.js";
import {SYNC_DELAY,nextSyncDelay,nextWakeAt,eligibleRecordGroups,chooseAutomaticGroup,handoffDelay} from "../services/adaptiveSyncSchedule.js";
import {beginCoordinatedSync,coordinatedRequest} from "../services/cloudSyncSession.js";
import {useEffect,useRef,useState} from "react";
import {exchangeLocations,locationSyncEnabled} from "../services/locationDriveSync.js";
import {exchangeStack,getStackSyncStatus} from "../services/stackDriveSync.js";
import {exchangeDetails,getDetailSyncStatus} from "../services/detailDriveSync.js";
const recordsFlag=id=>"friendshiptree_foreground_records_v1:"+id;
const flag=id=>"friendshiptree_foreground_sync_v1:"+id;
export function useForegroundSync({account,settingsOpen,changeKey,makeArgs,canRun}){
  const id=account?.permissionId;
  const [revision,setRevision]=useState(0),[status,setStatus]=useState({kind:"idle",message:""}),[busy,setBusy]=useState(false);
  const latest=useRef(null),running=useRef(false),paused=useRef(null),wake=useRef(null),blockedGroups=useRef(new Set()),groupCursor=useRef(0);
  let stack=null,details=null,enabled=false,recordsEnabled=false;
  try{if(id){stack=getStackSyncStatus(localStorage,id);details=getDetailSyncStatus(localStorage,id);enabled=localStorage.getItem(flag(id))==="1";recordsEnabled=localStorage.getItem(recordsFlag(id))==="1";}}catch{}
  const ready=!!stack?.joined&&!!details?.joined;
  latest.current={id,enabled,recordsEnabled,ready,settingsOpen,makeArgs,canRun};
  const run=async(mode="all",automatic=false,existingSession=null)=>{
    const l=latest.current;
    if(!l?.id||running.current||!l.canRun(automatic))return {ok:false,message:"Data sync is unavailable or already running."};
    if(automatic&&(!l.enabled||!l.ready||l.settingsOpen||document.hidden||navigator.onLine===false||paused.current===l.id))return;
    if(automatic&&!await automaticNetworkAllowed()){setStatus({kind:"idle",message:"Automatic sync paused until Wi-Fi."});return {ok:false,message:"Wi-Fi-only updates"};}
    if(!automatic&&!await confirmNetworkDownload("Synchronise with Google Drive","www.googleapis.com"))return {ok:false,message:"Sync cancelled."};
    if(running.current)return {ok:false,message:"Data sync is already running."};
    const accountId=l.id;
    if(!automatic){paused.current=null;blockedGroups.current.clear();}
    running.current=true;setBusy(true);setStatus({kind:"syncing",message:"Synchronising…"});
    const update=message=>{if(latest.current.id===accountId)setStatus({kind:"syncing",message});};
    let ownSession=null;
    try{
      const args=l.makeArgs(automatic);
      if(automatic){const original=args.request;args.request=async(...params)=>{if(!await automaticNetworkAllowed())throw Error("Network changed; automatic sync paused until Wi-Fi.");return original(...params)};}
      if(!existingSession&&l.ready&&mode==="all")ownSession=await beginCoordinatedSync({request:args.request,cleanupRequest:args.cleanupRequest,storage:localStorage,account:accountId,automatic,progress:update});
      const session=existingSession||ownSession,base={request:session?coordinatedRequest(args.request,session):args.request,account:accountId,storage:localStorage,progress:update};
      let stackResult=null,detailResult=null,locationResult=null;const recordResults=[],recordErrors=[];let rotationPending=false;
      if(mode==="all")stackResult=await exchangeStack({...base,mode:"sync",getCurrent:args.getCurrent,getNodes:args.getNodes,apply:args.applyStack});
      if(mode==="initial"||latest.current.ready)detailResult=await exchangeDetails({...base,getNodes:args.getNodes,apply:args.applyDetails,automatic,
        confirmInitial:async(plan,nodes)=>{
          const rows=plan.patches.map(p=>{const [id,field]=p.key.split(":");return (nodes.find(n=>n.id===id)?.label||id)+" — "+field+": "+(p.previous??"(unset)")+" → "+p.value;});
          // A deliberate review before adopting shared values, not silent initial overwrite.
          if(rows.length>40)throw Error("More than 40 initial field differences. Keep both versions; initial linking paused for a dedicated review.");
          return window.confirm("Initial details sync\nPublish "+plan.changes.length+" unshared fields; adopt "+plan.patches.length+" shared fields.\n"+rows.join("\n")+"\nConfirm to keep the shared values for the listed fields.");
        }});
      if(automatic&&mode==="all"&&locationSyncEnabled(localStorage,accountId))locationResult=await exchangeLocations({...base,automatic:true,bulk:false});
      if(automatic&&mode==="all"&&l.recordsEnabled&&args.recordBridge){
        const {resolvePreferences,resolveHabits,resolveHealth,...bridge}=args.recordBridge;
        const groups=eligibleRecordGroups({storage:localStorage,account:accountId,groups:GROUP_COLLECTIONS}).filter(g=>!blockedGroups.current.has(g));
        const selected=chooseAutomaticGroup(groups,groupCursor.current);groupCursor.current=selected.next;rotationPending=selected.next!==0;
        for(const group of selected.group?[selected.group]:[]){
          if(blockedGroups.current.has(group))continue;
          if(document.hidden||navigator.onLine===false||latest.current.id!==accountId||!latest.current.recordsEnabled)break;
          const result=await exchangeRecordGroup({...base,group,bridge,confirmFirst:()=>false});
          recordResults.push(result);
          if(!result.ok||result.acknowledgement?.error){
            const msg=result.acknowledgement?.error||result.message||"Review required";
            recordErrors.push(group+": "+msg);
            if(!/retry|network|offline|failed to fetch|pending|waiting/i.test(msg))blockedGroups.current.add(group);
          }
        }
      }
      if(latest.current.id!==accountId)return {ok:false,message:"Google account changed."};
      if(detailResult?.cancelled)setStatus({kind:"idle",message:"Initial review cancelled; no details changed."});
      else setStatus({kind:blockedGroups.current.size?"paused":recordErrors.length?"idle":"synced",message:"Stack "+(stackResult?stackResult.sent+" sent, "+stackResult.received+" received":"unchanged")+"; details "+(detailResult?detailResult.sent+" sent, "+detailResult.received+" received":"not linked")+(recordErrors.length?" · "+recordErrors.join("; "):recordResults.length?" · Linked records checked.":"")+(blockedGroups.current.size?" · Some categories paused; use Sync Now to review.":""),at:new Date().toISOString()});
      return {ok:!detailResult?.cancelled&&!recordErrors.length,stackResult,detailResult,locationResult,recordResults,rotationPending,message:detailResult?.cancelled?"Initial review cancelled.":"Data exchange complete."};
    }catch(e){
      if(latest.current.id===accountId){
        const message=e?.message||String(e);
        // Local activity may interrupt the exchange; leave it retryable.
        const retry=/local .*changed|another sync is running|another device is synchronising|shared sync ticket|retry when finished|offline|failed to fetch|network/i.test(message);
        if(!retry)paused.current=accountId;
        setStatus({kind:retry?"idle":"paused",message});
      }
      return {ok:false,message:e?.message||String(e)};
    }finally{try{await ownSession?.release();}finally{running.current=false;setBusy(false);setRevision(v=>v+1);if(!automatic)wake.current?.();}}
  };
  const runRef=useRef(run);runRef.current=run;
  useEffect(()=>{paused.current=null;blockedGroups.current.clear();groupCursor.current=0;setStatus({kind:"idle",message:""});},[id]);
  useEffect(()=>{
    if(!id||!enabled||!ready||settingsOpen)return;
    let active=true,timer=null,inFlight=false,delay=SYNC_DELAY.active,lastStarted=0,due=Infinity,notBefore=0,failures=0,dirty=false;
    const clear=()=>{clearTimeout(timer);timer=null;due=Infinity;};
    const schedule=(ms,force=false)=>{
      if(!active||document.hidden||navigator.onLine===false||paused.current===id)return;
      const now=Date.now(),at=nextWakeAt({now,lastStarted,requested:ms,notBefore});
      if(!force&&at>=due)return;
      clear();due=at;timer=setTimeout(check,Math.max(0,at-now));
    };
    const check=async()=>{
      clear();if(!active||inFlight||document.hidden||navigator.onLine===false||paused.current===id)return;
      inFlight=true;dirty=false;lastStarted=Date.now();
      try{
        const result=await runRef.current("all",true);
        if(!active)return;
        failures=result?.ok?0:failures+1;
        delay=nextSyncDelay({previous:delay,result,failures:Math.max(0,failures-1),dirty});
        const handoff=handoffDelay({result,random:Math.random()});if(result?.ok&&result.rotationPending)delay=Math.min(delay,SYNC_DELAY.active);delay=Math.max(delay,handoff);notBefore=Date.now()+handoff; if(!result?.ok)notBefore=Date.now()+delay;
      }catch{failures++;delay=nextSyncDelay({previous:delay,failures:failures-1});notBefore=Date.now()+delay;}finally{inFlight=false;schedule(delay);}
    };
    wake.current=()=>{dirty=true;if(!inFlight)schedule(SYNC_DELAY.edit);};
    const nutritionChanged=()=>wake.current?.();const nutritionEvents=["ft-quick-log-changed","ft-food-library-changed","ft-drink-presets-changed","ft-cronometer-history-changed","ft:daily-review-saved","ft-review-context-saved","ft-personal-experiments-changed"];for(const event of nutritionEvents)window.addEventListener(event,nutritionChanged);
    const resume=()=>{if(document.hidden||navigator.onLine===false)clear();else if(!inFlight)schedule(SYNC_DELAY.resume);};
    schedule(SYNC_DELAY.resume);document.addEventListener("visibilitychange",resume);window.addEventListener("online",resume);window.addEventListener("offline",resume);
    return()=>{active=false;clear();wake.current=null;for(const event of nutritionEvents)window.removeEventListener(event,nutritionChanged);document.removeEventListener("visibilitychange",resume);window.removeEventListener("online",resume);window.removeEventListener("offline",resume);};
  },[id,enabled,ready,settingsOpen,recordsEnabled]);
  useEffect(()=>{wake.current?.();},[changeKey]);
  const toggle=()=>{
    if(!id||!ready||busy)return;
    if(!enabled&&!window.confirm("Enable foreground Stack and personal-detail sync on this device? Changes to shared fields can apply automatically. Missing people and connections still use manual exchange."))return;
    localStorage.setItem(flag(id),enabled?"0":"1");paused.current=null;blockedGroups.current.clear();setStatus({kind:"idle",message:enabled?"Automatic sync disabled.":"Automatic sync enabled; close Settings to start. Linked location assignments also sync after location sharing is enabled."});setRevision(v=>v+1);
  };
  const toggleRecords=()=>{if(!id||!ready||busy)return;if(!recordsEnabled&&!window.confirm("Automatically exchange previously manually linked planner, health, habit and other record categories while the app is open? Existing category consent still applies. Photos and private calendar remain manual; conflicts pause for review."))return;localStorage.setItem(recordsFlag(id),recordsEnabled?"0":"1");blockedGroups.current.clear();paused.current=null;setRevision(v=>v+1);};
  return {enabled,recordsEnabled,toggleRecords,ready,busy,status,stackLinked:!!stack?.joined,detailLinked:!!details?.joined,lastSync:details?.lastSync||stack?.lastSync,run,toggle};
}
