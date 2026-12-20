import {searchPhotoRecovery,applyPhotoRepair,retainUnreadablePhoto,verifiedRepairCandidate} from "../services/photoRecovery.js";
import {beginCoordinatedSync,coordinatedRequest} from "../services/cloudSyncSession.js";
import {inspectDeviceAcknowledgements} from "../services/recordDeviceAcknowledgement.js";
import {OperationProgressFrame,OperationStageRow} from "./OperationProgress.jsx";
import {PHASES,formatElapsed,retryGroups} from "../services/syncProgressModel.js";
import {healthConflictLabel,healthConflictSummary} from "../services/nativeSummaryMerge.js";
import {habitConflictLabel} from "../services/habitConflictMerge.js";
import {SYNC_GROUPS,useSyncActivity,startSyncActivity,updateSyncActivity,reportSyncStage,finishSyncActivity} from "./SyncActivity.jsx";
import {exchangeLocations} from "../services/locationDriveSync.js";
import {exchangePrivateVault} from "../services/privateVaultDrive.js";
import {exchangePrivateActivities} from "../services/privateActivityDrive.js";
import {exchangePrivateHealth} from "../services/privateHealthDrive.js";
import {exchangeRecordGroup} from "../services/recordDriveSync.js";
import {photoNetworkAllowed,runCombinedSync,completionLabel} from "../services/combinedSync.js";
import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import {photoIssueLabel} from "../services/nativePhotoAccess.js";
import React,{useState,useRef,useEffect} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {exchangePhotos,pendingPhotoExchange,clearPendingPhotoExchange,queuePhotoUploads} from "../services/photoLibraryDrive.js";
import {getStackSyncStatus} from "../services/stackDriveSync.js";
const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:"var(--ft-ui-radius,8px)",background:"var(--ft-ui-accent,#2563eb)",color:"var(--ft-ui-on-accent,white)",fontSize:"var(--ft-ui-caption,12px)"};
const mb=b=>(b/1024/1024).toFixed(1)+" MiB";
const PhotoUpload=registerPlugin("PhotoUpload");
const eta=s=>!Number.isFinite(s)||s<0?"Calculating…":s===0?"Complete":s<60?"< 1 minute":s<3600?"~"+Math.ceil(s/60)+" min":"~"+Math.floor(s/3600)+" h "+Math.ceil((s%3600)/60)+" min";
const estimate=(done,total,bytes,totalBytes,started)=>{
  const work=bytes+done*65536,remaining=Math.max(0,totalBytes-bytes)+(total-done)*65536;
  return remaining===0?0:work>0?Math.ceil((Date.now()-started)/1000*remaining/work):-1;
};
export default function PhotoLibrarySync({account,makeArgs,recordBridge,openDatabase,getOwners,getPeople=()=>[],onDownloadProgress=()=>{},sync,beginSession=()=>true,endSession=()=>{}}){
  const [stores,setStores]=useState(["photos","gallery"]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[preview,setPreview]=useState(null),[reload,setReload]=useState(false);
  const [transfer,setTransfer]=useState(null),[showIssues,setShowIssues]=useState(false);
  const lock=useRef(false),timing=useRef(null),combinedLock=useRef(false);
  const [combinedBusy,setCombinedBusy]=useState(false),[combinedStatus,setCombinedStatus]=useState("");
  const [habitReview,setHabitReview]=useState(null),[habitChoices,setHabitChoices]=useState({});
  const habitReviewResolve=useRef(null),habitReviewPanel=useRef(null);
  const finishHabitReview=choices=>{const resolve=habitReviewResolve.current;habitReviewResolve.current=null;setHabitReview(null);setHabitChoices({});resolve?.(choices);};
  useEffect(()=>{setHabitReview(null);setHabitChoices({});return()=>{const resolve=habitReviewResolve.current;habitReviewResolve.current=null;resolve?.(null);};},[account?.permissionId]);
  useEffect(()=>{if(habitReview)habitReviewPanel.current?.scrollIntoView?.({block:"nearest"});},[habitReview]);
  const resolveHabits=(conflicts,{local,remote})=>new Promise(resolve=>{
    if(habitReviewResolve.current){resolve(null);return;}
    habitReviewResolve.current=resolve;setHabitChoices({});setHabitReview({kind:"habits",conflicts,lists:[...(local[0]?.lists||[]),...(remote[0]?.lists||[])]});
    reportSyncStage("Review habit differences","habits");
  });
  const healthPreferenceKey="friendshiptree_health_prefer_local_v1:"+account?.permissionId;
  const [preferLocalHealth,setPreferLocalHealth]=useState(()=>localStorage.getItem(healthPreferenceKey)==="1");
  const changeHealthPreference=checked=>{if(checked&&!window.confirm("Prefer this device only for unresolved Health Connect differences? Enable this on your primary health-recording device only. Shared Drive readings may come from another source. Missing local measurements will still be filled from Drive."))return;localStorage.setItem(healthPreferenceKey,checked?"1":"0");setPreferLocalHealth(checked);};
  const resolveHealth=conflicts=>new Promise(resolve=>{if(localStorage.getItem(healthPreferenceKey)==="1"){resolve(Object.fromEntries(conflicts.map(c=>[c.id,"local"])));return;}if(habitReviewResolve.current){resolve(null);return;}habitReviewResolve.current=resolve;setHabitChoices({});setHabitReview({kind:"health",conflicts});reportSyncStage("Review Health Connect differences","health");});
  const habitValue=value=>value===undefined?"Not present":typeof value==="object"?JSON.stringify(value,null,2):String(value);
  const activity=useSyncActivity();
  const sharedBusy=!!activity?.running;
  const [now,setNow]=useState(Date.now);useEffect(()=>{if(!sharedBusy)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[sharedBusy]);
  const [selection,setSelection]=useState(()=>SYNC_GROUPS.map(([id])=>id)),[selectionOpen,setSelectionOpen]=useState(false);
  const completionKey="friendshiptree_sync_completion_v1:"+account?.permissionId;
  const [completion,setCompletion]=useState(()=>{try{return JSON.parse(localStorage.getItem(completionKey)||"null")}catch{return null}});
  const finish=result=>{const value={...result,at:new Date().toISOString()};setCompletion(value);try{localStorage.setItem(completionKey,JSON.stringify(value))}catch{}};
  const photoConsentKey="friendshiptree_photo_sync_consent_v2:"+account?.permissionId;
  const [routinePhotos,setRoutinePhotos]=useState(()=>localStorage.getItem(photoConsentKey)==="1");
  const changeRoutinePhotos=checked=>{if(checked&&!window.confirm("Allow future ordinary photo transfers with this linked Google Drive without asking each time? Downloads can restore locally removed photos. Existing photos are never deleted or replaced. Private galleries remain separate."))return;localStorage.setItem(photoConsentKey,checked?"1":"0");setRoutinePhotos(checked);};
  const [deviceStatus,setDeviceStatus]=useState(null),[deviceStatusBusy,setDeviceStatusBusy]=useState(false),[deviceStatusError,setDeviceStatusError]=useState("");
  const refreshDevices=async()=>{if(deviceStatusBusy||sharedBusy||busy||!account||!sync?.ready)return;setDeviceStatusBusy(true);setDeviceStatusError("");try{setDeviceStatus(await inspectDeviceAcknowledgements({request:makeArgs().request,storage:localStorage,account:account.permissionId}));}catch(e){setDeviceStatusError(e.message||String(e));}finally{setDeviceStatusBusy(false);}};
  const native=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("PhotoUpload");
  const [nativeStatus,setNativeStatus]=useState(null),[nativeError,setNativeError]=useState(""),[wifi,setWifi]=useState(()=>{try{return localStorage.getItem("ft_photo_wifi_only")!=="0"}catch{return true}});
  const changeWifi=checked=>{setWifi(checked);try{localStorage.setItem("ft_photo_wifi_only",checked?"1":"0")}catch{}};
  const allowPhotos=()=>photoNetworkAllowed({wifiOnly:wifi,online:navigator.onLine!==false,readNetwork:async()=>native?PhotoUpload.networkStatus():{wifi:navigator.connection?.type==="wifi",validated:navigator.onLine!==false}});
  const queued=nativeStatus?.phase==="queued",staging=nativeStatus?.phase==="staging",nativeBlocked=native&&(!nativeStatus||queued||staging);
  useEffect(()=>{
    if(!native)return;
    let disposed=false;
    const poll=async()=>{try{const result=await PhotoUpload.status();if(!disposed){setNativeStatus(result);setNativeError("");}}catch(e){if(!disposed)setNativeError(e?.message||String(e));}};
    poll();const timer=setInterval(poll,2000);
    document.addEventListener("visibilitychange",poll);
    return()=>{disposed=true;clearInterval(timer);document.removeEventListener("visibilitychange",poll);};
  },[native,account?.permissionId]);
  const reportTransfer=p=>{
    if(p.downloadTotal>0)onDownloadProgress({kind:"download",status:"loading",done:p.downloadDone,total:p.downloadTotal});
    if(!timing.current)timing.current={upload:Date.now(),download:p.uploadTotal===0?Date.now():null};
    if(p.uploadDone===p.uploadTotal&&timing.current.download===null)timing.current.download=Date.now();
    const uploadEta=estimate(p.uploadDone,p.uploadTotal,p.uploadBytes,p.totalUploadBytes,timing.current.upload),downloadEta=timing.current.download===null?-1:estimate(p.downloadDone,p.downloadTotal,p.downloadBytes,p.totalDownloadBytes,timing.current.download);
    setTransfer({...p,uploadEta,downloadEta});
    if(combinedLock.current){const uploading=p.uploadDone<p.uploadTotal;reportSyncStage(uploading?"Uploading photos":p.downloadDone<p.downloadTotal?"Downloading photos":"Verifying photo exchange","photos");updateSyncActivity({eta:uploading?uploadEta:downloadEta,transfer:{...p,uploadEta,downloadEta}});}
  };
  let linked=false;try{linked=getStackSyncStatus(localStorage,account?.permissionId)?.joined===true}catch{}
  const pending=account?pendingPhotoExchange(localStorage,account.permissionId):null;
  const run=async (mode,selectedStores=stores,{combined=false,session=null}={})=>{
    if(!account||!linked||lock.current||!selectedStores.length||nativeBlocked)return {ok:false,message:"Photo exchange unavailable or a background upload is pending."};
    if(navigator.onLine===false){setStatus("No internet connection. Connect to Wi-Fi and retry.");return {ok:false,message:"No internet connection."};}
    lock.current=true;onDownloadProgress(null);setBusy(true);setStatus("Checking Google account…");setPreview(null);setTransfer(null);timing.current=null;setShowIssues(false);setStores([...selectedStores]);
    let didDownload=false;
    try{
      const rawArgs=makeArgs(),args=session?{...rawArgs,request:coordinatedRequest(rawArgs.request,session),uploadNamed:async(...values)=>{await session.guard(true);const result=await rawArgs.uploadNamed(...values);await session.guard(true);return result;}}:rawArgs;
      const requireNetwork=async()=>{if(!await allowPhotos())throw Error("Photo exchange paused — connect to Wi-Fi and retry.");};
      await requireNetwork();
      const common={...args,request:async(...values)=>{await requireNetwork();const result=await args.request(...values);await requireNetwork();return result;},uploadNamed:async(...values)=>{await requireNetwork();const result=await args.uploadNamed(...values);await requireNetwork();return result;},account:account.permissionId,storage:localStorage,db:await openDatabase(),getOwners,stores:selectedStores,progress:message=>{setStatus(message);if(combined)reportSyncStage(message,"photos");}};
      if(native){
        const current=await PhotoUpload.status();setNativeStatus(current);
        if(["queued","staging"].includes(current.phase))throw Error("A background upload is already pending");
      }
      if(native&&mode==="upload"){
        const result=await queuePhotoUploads({...common,email:account.email,native:PhotoUpload,wifi,
          confirm:p=>{setPreview(p);return window.confirm("Prepare "+p.upload.length+" missing photo associations ("+mb(p.uploadBytes)+" new image bytes) for background upload? "+(wifi?"Waits for unmetered network (usually Wi-Fi). ":"Mobile data allowed. ")+"Keep Settings open until preparation finishes. Then you may lock the phone. A private temporary copy of queued photo data is stored until verified. Existing photos are not deleted or replaced.");}});
        setPreview(result.preview);
        if(result.queued){setNativeStatus(result.queued);setStatus("Queued. You can close Settings or lock your phone. Android will retry when possible.");if(pending?.mode==="upload"&&pending.stores.length===selectedStores.length&&selectedStores.every(s=>pending.stores.includes(s)))clearPendingPhotoExchange(localStorage,account.permissionId);}
        else setStatus(result.cancelled?"Cancelled; no photos queued.":result.preview?.editUpload?.length?"No new images. Use normal photo sync to exchange metadata corrections.":"No missing photos to upload.");
        return {ok:!result.cancelled,message:result.queued?"Background upload queued.":result.cancelled?"Photo exchange cancelled.":"No missing photos to upload."};
      }
      const result=await exchangePhotos({...common,mode,onTransfer:reportTransfer,
        confirm:(p,m)=>{setPreview(p);if(combined&&(!p.upload.length&&!p.download.length&&!p.editUpload.length&&!p.editDownload.length||localStorage.getItem(photoConsentKey)==="1"))return true;if(combined)reportSyncStage("Waiting for photo transfer approval","photos");const approved=window.confirm("Photo library exchange\n"+(m!=="download"?"Upload "+p.upload.length+" missing photo associations ("+mb(p.uploadBytes)+" new image bytes).\n":"")+(m!=="upload"?"Download "+p.download.length+" missing photo associations (up to "+mb(p.downloadBytes)+" unique image bytes).\n":"")+"Metadata corrections: "+p.editUpload.length+" to upload, "+p.editDownload.length+" to download.\n"+p.missingOwners+" associations skipped because their person/group is absent.\n"+p.issues+" unreadable local records skipped.\nExisting image files are never replaced or deleted. Tag and date corrections can be merged. Downloading may restore a photo you removed locally. "+(combined?"Approve this and future ordinary photo transfers? You can revoke permission in Sync settings.":"Continue?"));if(approved&&combined){localStorage.setItem(photoConsentKey,"1");setRoutinePhotos(true);}return approved;},
        onDownloaded:()=>{didDownload=true;setReload(true);}});
      setPreview(result.preview);
      if(result.cancelled)setStatus("Cancelled; no photos transferred.");
      else if(mode==="inspect")setStatus("Library checked. Choose an exchange direction.");
      else{if(result.downloaded>0)onDownloadProgress({kind:"download",status:"complete",done:result.downloaded,total:result.downloaded});setStatus("Exchange complete: "+result.uploaded+" associations uploaded, "+result.blobsUploaded+" new unique images uploaded, "+result.downloaded+" associations downloaded, "+(result.metadataUploaded||0)+" metadata updates uploaded, "+(result.metadataDownloaded||0)+" applied.");if(result.downloaded||result.metadataDownloaded)setReload(true);}
      return {ok:!result.cancelled,message:result.cancelled?"Photo exchange cancelled.":(result.preview?.missingOwners||result.preview?.issues)?"Photo exchange finished; some records need attention.":"Photo exchange complete.",issues:result.preview?.issues||0,missingOwners:result.preview?.missingOwners||0,uploaded:(result.uploaded||0)+(result.metadataUploaded||0),downloaded:(result.downloaded||0)+(result.metadataDownloaded||0),blobsUploaded:result.blobsUploaded||0,localReused:result.preview?.localReused||0,localChecked:result.preview?.localChecked||0,cloudReused:result.preview?.cloudReused||0,cloudFetched:result.preview?.cloudFetched||0,issueDetails:result.preview?.issueDetails||[],retainedDetails:result.preview?.retainedDetails||[]};
    }catch(e){onDownloadProgress(null);setStatus((e?.message||String(e))+" Successfully saved photos remain intact. Reconnect and retry or resume any unfinished exchange.");if(didDownload)setReload(true);return {ok:false,message:e?.message||String(e)};}
    finally{lock.current=false;setBusy(false);}
  };
  const [vaultBusy,setVaultBusy]=useState(false),[vaultStatus,setVaultStatus]=useState("");
  const syncVault=async()=>{
    if(!account||!linked||sharedBusy||busy||vaultBusy||lock.current||nativeBlocked)return;
    if(!window.confirm("Synchronise encrypted private photos with "+(account.email||"the connected Google account")+"? Only encrypted files are exchanged. Use the same PIN or passphrase on both devices."))return;
    if(!beginSession()){setVaultStatus("Another data operation is running.");return;}
    lock.current=true;setVaultBusy(true);setBusy(true);setVaultStatus("Checking encrypted gallery…");
    try{
      const args=makeArgs();
      const network=async()=>{if(!await allowPhotos())throw Error("Private photo sync paused — check your network setting.")};
      await network();
      const result=await exchangePrivateVault({...args,account:account.permissionId,storage:localStorage,request:async(...values)=>{await network();return args.request(...values)},uploadNamed:async(...values)=>{await network();return args.uploadNamed(...values)},progress:setVaultStatus});
      setVaultStatus(result.configured?"Encrypted gallery synced: "+result.uploaded+" uploaded · "+result.downloaded+" downloaded.":"No private gallery configured on either device.");
    }catch(e){setVaultStatus(e.message||"Private gallery sync failed. Retry; saved files are retained.")}
    finally{lock.current=false;setVaultBusy(false);setBusy(false);endSession()}
  };
  const [calendarVaultStatus,setCalendarVaultStatus]=useState("");
  const [healthVaultStatus,setHealthVaultStatus]=useState("");
  const syncHealthVault=async()=>{if(!account||!linked||sharedBusy||busy||vaultBusy||lock.current||nativeBlocked)return;
    if(!window.confirm("Exchange encrypted blood tests and health assessments with "+(account.email||"your linked Google account")+"? This is separate from ordinary health sync. Sync your existing vault to a new device before creating another vault. Both copies will be retained if they conflict. Drive retains encrypted revision history."))return;
    if(!beginSession()){setHealthVaultStatus("Another data operation is running.");return;}
    lock.current=true;setVaultBusy(true);setBusy(true);try{const args=makeArgs(),result=await exchangePrivateHealth({...args,account:account.permissionId,storage:localStorage,progress:setHealthVaultStatus});setHealthVaultStatus(result.configured?"Encrypted health records synced: "+result.sent+" sent · "+result.received+" received. Unlock health records again to review.":"No encrypted health records on either device.");}catch(e){setHealthVaultStatus(e.message||"Encrypted health sync incomplete");}finally{lock.current=false;setVaultBusy(false);setBusy(false);endSession();}
  };
  const syncCalendarVault=async()=>{if(!account||!linked||sharedBusy||busy||vaultBusy||lock.current||nativeBlocked)return;if(!window.confirm("Exchange encrypted calendar records with "+(account.email||"the connected Google account")+"? Use a strong passphrase. The actual data and calibration are encrypted; fingerprint enrolment stays on this device."))return;if(!beginSession())return;lock.current=true;setVaultBusy(true);setBusy(true);try{const args=makeArgs(),result=await exchangePrivateActivities({...args,account:account.permissionId,storage:localStorage,progress:setCalendarVaultStatus});setCalendarVaultStatus(result.configured?"Encrypted calendar synced: "+result.sent+" sent · "+result.received+" received.":"No encrypted calendar on either device.");}catch(e){setCalendarVaultStatus(e.message||"Calendar sync incomplete");}finally{lock.current=false;setVaultBusy(false);setBusy(false);endSession();}};
  const syncNow=async(requested=selection)=>{
    if(sharedBusy||combinedLock.current||lock.current||!sync?.ready||!account||!requested.length)return;
    if(!beginSession()){finish({ok:false,message:"Another data operation is running. Retry when it finishes."});return;}
    const selected=[...requested];setSelection(SYNC_GROUPS.map(([id])=>id));setSelectionOpen(false);
    combinedLock.current=true;setCombinedBusy(true);startSyncActivity(account.permissionId,selected);
    const report=message=>{setCombinedStatus(message);reportSyncStage(message)};
    const done=[];
    const finishActivity=result=>{const timing=finishSyncActivity({ok:result.ok,deferred:!!(result.waitingForDevice||result.photosDeferred||result.locationDeferred||result.locationDisabled||result.issues||result.missingOwners),label:completionLabel(result),message:result.message});finish({...result,selected,done:[...done],retry:retryGroups(selected,done,result),timing:timing?{startedAt:timing.startedAt,finishedAt:timing.finishedAt,phaseTimes:timing.phaseTimes,groupTimes:timing.groupTimes}:null});};
    let session=null;
    try{
      session=await beginCoordinatedSync({request:makeArgs().request,storage:localStorage,account:account.permissionId,progress:report});
      const sessionArgs=()=>{const raw=makeArgs();return {...raw,request:coordinatedRequest(raw.request,session),uploadNamed:async(...values)=>{await session.guard(true);const value=await raw.uploadNamed(...values);await session.guard(true);return value;}};};
      const result=await runCombinedSync({syncData:()=>sync.run("all",false,session),syncRecords:async group=>{const args=sessionArgs();if(group==="privateCalendar"){try{const result=await exchangePrivateActivities({...args,account:account.permissionId,storage:localStorage,progress:report});return {ok:true,...result};}catch(e){return {ok:false,message:e.message};}}return exchangeRecordGroup({request:args.request,account:account.permissionId,storage:localStorage,group,bridge:{...recordBridge,resolveHabits,resolveHealth},progress:report,confirmFirst:async (name,counts)=>{if(["wellbeing","health","nutrition","habits","adventure","journals","preferences"].includes(group)&&(!localStorage.getItem("friendshiptree_"+group+"_sync_consent:"+account.permissionId)||(group==="nutrition"&&!localStorage.getItem("friendshiptree_nutrition_v2_sync_consent:"+account.permissionId)))){if(!window.confirm("Sync "+({wellbeing:"mood and body composition",health:"saved sleep and health measurements",nutrition:"food diary, meals and drinks, recipes, food trackers, preferences and imported nutrition history",habits:"habit history and goals",adventure:"reviewed location and journey corrections",journals:"film and series journal records (not local poster images)",preferences:"colour palettes, calendar display, route style and task sorting preferences"}[group])+" with "+(account.email||"your linked Google Drive")+"? These are ordinary Drive JSON files, not the encrypted private calendar."))return false;localStorage.setItem("friendshiptree_"+group+"_sync_consent:"+account.permissionId,"1");if(group==="nutrition")localStorage.setItem("friendshiptree_nutrition_v2_sync_consent:"+account.permissionId,"1");}return true;}});},syncLocations:()=>{const args=sessionArgs();return exchangeLocations({request:args.request,account:account.permissionId,storage:localStorage,bulk:true,progress:report,allowBulk:()=>photoNetworkAllowed({wifiOnly:true,online:navigator.onLine!==false,readNetwork:async()=>native?PhotoUpload.networkStatus():{wifi:navigator.connection?.type==="wifi",validated:navigator.onLine!==false}})})},syncPhotos:()=>run("both",["photos","gallery"],{combined:true,session}),allowPhotos,report,selected,onStage:group=>reportSyncStage("Checking for changes",group),onDone:group=>{done.push(group);updateSyncActivity({done:[...done]})}});
      setCombinedStatus(result.message);finishActivity(result);
    }catch(e){const message=e?.message||String(e);setCombinedStatus(message);finishActivity({ok:false,message,waitingForDevice:/^Another device is synchronising/.test(message)});}
    finally{try{await session?.release();}finally{combinedLock.current=false;endSession();setCombinedBusy(false);}}
  };
  const [repair,setRepair]=useState(null),[repairBusy,setRepairBusy]=useState(false),[repairMessage,setRepairMessage]=useState("");
  const repairPanel=useRef(null);useEffect(()=>{if(repair||repairBusy)repairPanel.current?.scrollIntoView?.({block:"nearest"});},[repair,repairBusy]);
  const searchRepair=async(issue,cloud=false)=>{
    if(repairBusy||busy||sharedBusy||lock.current||!beginSession())return;
    lock.current=true;setBusy(true);setRepairBusy(true);setRepairMessage("Checking original…");setRepair(null);
    try{
      const db=await openDatabase(),fs=window.Capacitor?.Plugins?.Filesystem;
      const folder=localStorage.getItem("ft_backup_folder_name")||"FriendshipTree Backups";
      const result=await searchPhotoRecovery({db,store:issue.store,key:issue.key,fs,folder,request:cloud?makeArgs().request:null,progress:setRepairMessage});
      setRepair({issue,...result});setRepairMessage(result.candidates.length?"Verified candidate found. Check the image before applying.":"No verified copy found in the sources checked. "+result.notes.join(" "));
    }catch(e){setRepairMessage(e.message||String(e));}
    finally{lock.current=false;setRepairBusy(false);setBusy(false);endSession();}
  };
  const commitRepair=async(candidate,retain=false)=>{
    if(!repair||repairBusy||busy||sharedBusy||lock.current||!beginSession())return;
    lock.current=true;setBusy(true);setRepairBusy(true);
    try{
      const db=await openDatabase();
      if(retain){await retainUnreadablePhoto(db,repair.issue.store,repair.issue.key,repair.original);setRepairMessage("Original retained. Routine sync will skip it until edited or explicitly rechecked.");}
      else{await applyPhotoRepair(db,repair.issue.store,repair.issue.key,repair.original,candidate.record);setRepairMessage("Verified photo saved. Original retained in the record. Reopen to display the repaired image.");setReload(true);}
      setRepair(null);
    }catch(e){setRepairMessage(e.message||String(e));}
    finally{lock.current=false;setRepairBusy(false);setBusy(false);endSession();}
  };
  const replacementFile=async(file)=>{
    if(!file||!repair||repairBusy)return;
    if(file.size>30*1024*1024){setRepairMessage("Choose an image smaller than 30 MiB.");return;}
    try{
      const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      const record=await verifiedRepairCandidate({...repair.original,dataUrl,originalFilename:file.name,originalMime:file.type,originalSizeBytes:String(file.size)});
      setRepair(prev=>prev?{...prev,candidates:[...prev.candidates,{source:"Selected replacement",record}]}:prev);setRepairMessage("Check the selected image before applying.");
    }catch(e){setRepairMessage(e.message||String(e));}
  };
  const repairButton=issue=><button type="button" style={button} disabled={sharedBusy||busy||repairBusy} onClick={()=>searchRepair(issue)}>Repair photo</button>;
  const choose=(store,checked)=>{setStores(prev=>checked?[...prev,store]:prev.filter(x=>x!==store));setPreview(null);};
  const last=account?localStorage.getItem("friendshiptree_photo_last_v1:"+account.permissionId):null;
  return <div style={{marginTop:10,borderTop:"1px solid var(--ft-ui-grid,#64748b)",paddingTop:8,fontSize:"var(--ft-ui-caption,12px)"}}>
    <SyncSectionTitle title="Synchronise devices"><p>Both devices use the same linked Drive workspace, with incremental record revisions, shared photo content and a separate acknowledgement per installation. Recovery backups are independent. Revision history is retained while device reconciliation is being verified.</p><p>Sync Stack layout, linked personal details and location assignments over Wi-Fi or mobile data. Imported visit history, recorded routes and offline maps transfer on Wi-Fi, followed by photos under their own network policy. Existing map files are reused. Manual Sync Now also exchanges planner records, mood, body composition, saved sleep and recovery history, food diary, habit goals, Adventure corrections and film/series journal records (local embedded posters excluded), plus shared appearance and selected preferences. Device-specific settings are not exchanged. Habit lists, today counts, history and scores are exchanged together to prevent double-counting. Conflicting edits require review. Encrypted calendar data uses its separate protected format. New people, connections and other journals still need their existing tools or further integration. Optional automatic sync slows down when unchanged. Previously linked record categories can be enabled separately; photos and encrypted private calendar stay manual.</p></SyncSectionTitle>
    <div style={{display:"flex",gap:3,margin:"5px 0"}}>
      <button type="button" style={{...button,flex:1,fontSize:"var(--ft-ui-body,14px)",padding:"12px 8px",margin:0,background:"var(--ft-ui-accent,#2563eb)"}} disabled={sharedBusy||busy||sync?.busy||!sync?.ready||!account||!selection.length} onClick={()=>syncNow()}>Sync Now</button>
      <button type="button" style={{...button,margin:0,fontSize:16}} aria-label="Choose what to synchronise" aria-expanded={selectionOpen} disabled={sharedBusy} onClick={()=>setSelectionOpen(v=>!v)}>▾</button>
    </div>
    {selectionOpen&&<div style={{padding:8,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)"}}>{SYNC_GROUPS.map(([id,label])=><label key={id} style={{display:"block",padding:"5px 0"}}><input type="checkbox" checked={selection.includes(id)} onChange={e=>setSelection(prev=>e.target.checked?[...prev,id]:prev.filter(x=>x!==id))}/> {label}</label>)}</div>}
    {habitReview?<div ref={habitReviewPanel} role="region" aria-label={habitReview.kind==="health"?"Review health differences":"Review habit differences"} style={{margin:"8px 0",padding:10,border:"1px solid #d97706",borderRadius:"var(--ft-ui-card-radius,10px)"}}>
      <strong>Review {habitReview.kind==="health"?"Health Connect":"habit"} differences ({habitReview.conflicts.length})</strong>
      <p>Independent changes are combined. Choose the correct value for each overlapping difference. {habitReview.kind==="health"?"Measurements are not added together; related readings stay together.":"Counts are not added together and accumulated scores are not recalculated."} Both pre-review versions are retained before applying.</p>
      {habitReview.kind==="health"&&<><p>Only differences that cannot be safely combined are shown. Fetch times are not measurement times; the original sensor source is unavailable.</p><div style={{display:"flex",gap:6,flexWrap:"wrap"}}><button style={button} onClick={()=>setHabitChoices(Object.fromEntries(habitReview.conflicts.map(c=>[c.id,"local"])))}>Prefer this device for all shown</button><button style={button} onClick={()=>setHabitChoices(Object.fromEntries(habitReview.conflicts.map(c=>[c.id,"remote"])))}>Prefer Drive for all shown</button></div></>}
      {habitReview.conflicts.map(c=><div key={c.id} style={{borderTop:"1px solid var(--ft-ui-grid,#64748b)",padding:"8px 0"}}>
        <strong>{habitReview.kind==="health"?healthConflictLabel(c.path):habitConflictLabel(c.path,habitReview.lists)}</strong>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>
          {["local","remote"].map(side=><button type="button" key={side} aria-pressed={habitChoices[c.id]===side} onClick={()=>setHabitChoices(prev=>({...prev,[c.id]:side}))} style={{textAlign:"left",border:"1px solid "+(habitChoices[c.id]===side?"#22c55e":"#64748b"),borderRadius:"var(--ft-ui-radius,8px)",padding:6,color:"inherit",background:"transparent",minWidth:0}}>
            <strong>{side==="local"?"This device":"Shared Drive"} {habitChoices[c.id]===side?"✓":""}</strong>{habitReview.kind==="health"?<div style={{paddingTop:6,overflowWrap:"anywhere"}}>{healthConflictSummary(c.path,c[side]).map((line,i)=><div key={i} style={{fontSize:i===0?16:11,fontWeight:i===0?650:400,marginBottom:4}}>{line}</div>)}{c[side+"Fetched"]&&<small style={{opacity:.75}}>Fetched: {new Date(c[side+"Fetched"]).toLocaleString("en-GB")}</small>}</div>:<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",fontFamily:"inherit",fontSize:"var(--ft-ui-caption,12px)",maxHeight:160,overflowY:"auto"}}>{habitValue(c[side])}</pre>}
          </button>)}
        </div>
      </div>)}
      <button type="button" style={button} disabled={!habitReview.conflicts.every(c=>["local","remote"].includes(habitChoices[c.id]))} onClick={()=>finishHabitReview(habitChoices)}>Apply choices and continue</button>
      <button type="button" style={{...button,background:"transparent",border:"1px solid currentColor",color:"inherit"}} onClick={()=>finishHabitReview(null)}>Not now</button>
    </div>:sharedBusy&&<p>Synchronisation is running. You can close Settings and continue using the app.</p>}
    {!sync?.ready&&<p>Complete device linking below first.</p>}
    <label className="ft-settings-row ft-sync-option"><input type="checkbox" role="switch" className="ft-settings-switch" checked={!!sync?.enabled} disabled={!sync?.ready||sharedBusy||combinedBusy||busy||sync?.busy} onChange={sync?.toggle}/> Automatic data sync while using the app</label>
    <label className="ft-settings-row ft-sync-option"><input type="checkbox" role="switch" className="ft-settings-switch" checked={!!sync?.recordsEnabled} disabled={!sync?.enabled||!sync?.ready||sharedBusy||combinedBusy||busy||sync?.busy} onChange={sync?.toggleRecords}/> Include previously linked record categories in automatic sync</label>
    <label className="ft-settings-row ft-sync-option"><input type="checkbox" role="switch" className="ft-settings-switch" checked={wifi} disabled={sharedBusy||combinedBusy||busy||queued||staging} onChange={e=>changeWifi(e.target.checked)}/> Photos on Wi-Fi only</label>
    <label style={{display:"block",margin:"8px 0"}}><input type="checkbox" checked={preferLocalHealth} disabled={sharedBusy||busy||!account} onChange={e=>changeHealthPreference(e.target.checked)}/> Prefer this device for unresolved Health Connect differences</label>
    <label style={{display:"block",margin:"8px 0"}}><input type="checkbox" checked={routinePhotos} disabled={sharedBusy||busy||!account} onChange={e=>changeRoutinePhotos(e.target.checked)}/> Remember approval for routine photo exchange</label>
    {(combinedBusy||completion)&&(()=>{const active=combinedBusy&&activity?.running,details=active?activity:completion?.timing,selected=active?activity.selected:completion?.selected||[],done=active?activity.done:completion?.done||[],transferNow=active?activity.transfer:null,warning=!active&&!!(completion?.issues||completion?.missingOwners||completion?.photosDeferred||completion?.locationDeferred||completion?.locationDisabled);
      if(!active&&!completion)return null;
      return <OperationProgressFrame title={active?"Synchronising…":completionLabel(completion)} elapsed={details?(active?now:details.finishedAt)-details.startedAt:0} tone={active?"#64748b":completion?.waitingForDevice?"#d97706":!completion?.ok?"#ef4444":warning?"#d97706":"#16a34a"}>
       {details&&(()=>{const waiting=(details.phaseTimes?.queue||0)+(active&&activity.phase==="queue"?Math.max(0,now-activity.phaseAt):0),total=Math.max(0,(active?now:details.finishedAt)-details.startedAt);return <small style={{display:"block",margin:"4px 0"}}>Waiting for device: {formatElapsed(waiting)} · Other sync time: {formatElapsed(Math.max(0,total-waiting))}</small>})()}
       {selected.length>0&&<><progress aria-label="Completed selected categories" value={done.length} max={selected.length} style={{width:"100%"}}/><small>{done.length} / {selected.length} categories complete</small></>}
       {selected.map(id=><OperationStageRow key={id} label={SYNC_GROUPS.find(g=>g[0]===id)?.[1]||id} status={done.includes(id)?!active&&completion?.retry?.includes(id)?"attention":"complete":active&&activity.group===id?"running":active?"pending":"attention"} duration={active&&activity.group===id?now-activity.groupAt:details?.groupTimes?.[id]}/>)}
       {active&&<p><strong>{activity.stage}</strong>{Number.isFinite(activity.eta)&&activity.eta>0&&<small> · Transfer ~{formatElapsed(activity.eta*1000)} left</small>}</p>}
       {transferNow&&<div>{transferNow.uploadTotal>0&&<><small>Upload {transferNow.uploadDone}/{transferNow.uploadTotal} · {mb(transferNow.uploadBytes)} / {mb(transferNow.totalUploadBytes)} MiB</small><progress aria-label="Photo upload" value={transferNow.uploadDone} max={transferNow.uploadTotal} style={{width:"100%"}}/></>}{transferNow.downloadTotal>0&&<><small>Download {transferNow.downloadDone}/{transferNow.downloadTotal} · {mb(transferNow.downloadBytes)} / {mb(transferNow.totalDownloadBytes)} MiB</small><progress aria-label="Photo download" value={transferNow.downloadDone} max={transferNow.downloadTotal} style={{width:"100%"}}/></>}</div>}
       {!active&&<><p>{completion.message}</p>{completion.dataSynced&&<p>Data: {completion.dataSent} changes sent · {completion.dataReceived} received</p>}{Number.isFinite(completion.recordSkipped)&&<small>{completion.recordSkipped} record collections verified unchanged without full replay.</small>}{completion.photosSynced&&<p>Photos: {completion.uploaded} associations sent · {completion.downloaded} received</p>}{completion.retry?.length>0&&<button style={button} disabled={sharedBusy||busy||sync?.busy||!sync?.ready} onClick={()=>syncNow(completion.retry)}>Retry remaining categories ({completion.retry.length})</button>}
       {completion.issueDetails?.length>0&&<details><summary>{completion.issueDetails.length} unreadable photo records</summary><ul style={{overflowWrap:"anywhere"}}>{completion.issueDetails.map((issue,i)=><li key={i}>{photoIssueLabel(issue,getPeople())} · {issue.message}<div>{repairButton(issue)}</div></li>)}</ul><p>Repair searches the stored image and device recovery copies first. No unreadable record is removed automatically.</p></details>}
       {completion.retainedDetails?.length>0&&<details><summary>{completion.retainedDetails.length} damaged photos retained for recovery</summary><ul>{completion.retainedDetails.map((issue,i)=><li key={i}>{photoIssueLabel(issue,getPeople())}<div>{repairButton(issue)}</div></li>)}</ul></details>}
       <p style={{opacity:.8}}>Finished: {new Date(completion.at).toLocaleString("en-GB")}</p></>}
       {details&&<details><summary>Performance details</summary>{PHASES.filter(([key])=>Object.hasOwn(details.phaseTimes||{},key)||active&&activity.phase===key).map(([key,label])=><OperationStageRow key={key} label={label} status={active&&activity.phase===key?"running":"complete"} duration={(details.phaseTimes?.[key]||0)+(active&&activity.phase===key?Math.max(0,now-activity.phaseAt):0)}/>)}{!active&&completion.photosSynced&&<p>Local photo index: {completion.localReused} reused · {completion.localChecked} checked<br/>Drive photo index: {completion.cloudReused} reused · {completion.cloudFetched} fetched</p>}</details>}
      </OperationProgressFrame>;})()}
    {(repair||repairMessage)&&<div ref={repairPanel} style={{margin:"8px 0",padding:10,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-card-radius,10px)"}} role="region" aria-label="Photo recovery">
      <strong>{repair?photoIssueLabel(repair.issue,getPeople()):"Photo recovery"}</strong>
      <p role="status">{repairMessage}</p>
      {repair&&<>{repair.candidates.map((c,i)=><div key={i} style={{margin:"8px 0"}}><img src={c.record.dataUrl} alt="Candidate recovery image" style={{display:"block",maxWidth:"100%",maxHeight:160,objectFit:"contain",borderRadius:"var(--ft-ui-radius,8px)"}}/><small>{c.source} · {c.record.fp.bytes.toLocaleString("en-GB")} bytes</small><div><button style={button} disabled={repairBusy} onClick={()=>commitRepair(c)}>Use this verified image</button></div></div>)}
      {!repair.candidates.length&&<><button style={button} disabled={repairBusy||!account} onClick={()=>searchRepair(repair.issue,true)}>Search Drive recovery copies</button><label style={{display:"block",marginTop:8}}>Choose a replacement image<input type="file" accept="image/*" disabled={repairBusy} onChange={e=>replacementFile(e.target.files?.[0])}/></label></>}
      <button style={button} disabled={repairBusy} onClick={()=>commitRepair(null,true)}>Retain damaged record for later</button>
      <button style={{...button,background:"transparent",border:"1px solid currentColor",color:"inherit"}} disabled={repairBusy} onClick={()=>{setRepair(null);setRepairMessage("");}}>Close</button></>}
    </div>}
    {!combinedBusy&&status&&<p role="status" aria-live="polite">{status}</p>}
    {sync?.lastSync&&<p>Last data exchange: {new Date(sync.lastSync).toLocaleString("en-GB")}</p>}
    {last&&<p>Last photo exchange: {new Date(last).toLocaleString("en-GB")}</p>}
    <details style={{marginTop:10}}><summary style={{cursor:"pointer",fontWeight:700}}>Linked device status</summary>
    <button style={button} disabled={deviceStatusBusy||sharedBusy||busy||!account||!sync?.ready} onClick={refreshDevices}>{deviceStatusBusy?"Checking…":"Check device acknowledgements"}</button>
    {deviceStatusError&&<p role="status">{deviceStatusError}</p>}
    {deviceStatus&&<><small>Last checked: {new Date(deviceStatus.checkedAt).toLocaleString("en-GB")}</small><p>Comparison with this device's last confirmed record revisions, not a complete check of photos, maps or other collections.</p>
    {deviceStatus.devices.length===0&&<p>No device acknowledgements found yet.</p>}
    {deviceStatus.devices.map(d=><div key={d.device} style={{padding:"6px 0",borderTop:"1px solid var(--ft-ui-grid,#64748b)"}}><strong>{d.isLocal?"This device":"Linked installation · "+d.device.slice(-6)}</strong><div>{d.at?"Acknowledgement updated "+new Date(d.at).toLocaleString("en-GB"):"Update time unavailable"}</div><small>{d.matching} / {d.compared} known record revisions match · {d.acknowledged} acknowledged collections</small></div>)}
    {deviceStatus.localPending&&<p>Local acknowledgement pending. Retry synchronisation.</p>}</>}
    </details>
    {reload&&<><p>New photos are saved. Reopen to display them.</p><button style={button} disabled={combinedBusy||busy} onClick={()=>{if(window.confirm("Reload FriendshipTree to display downloaded photos?"))window.location.reload();}}>Reload photos</button></>}
    <details style={{marginTop:12}}><summary style={{cursor:"pointer",fontWeight:700}}>Photo transfer details & advanced tools</summary><fieldset disabled={sharedBusy||combinedBusy||sync?.busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
    <SyncSectionTitle title="Google Drive photo library"><p>Photos stay on this device. Exchange missing images and associations only when requested. Same bytes are shared across people and galleries; existing dated backups are not modified. {native?"Upload missing photos uses Android background work after preparation. Two-way Sync Now can continue while you use the app; keep the app running.":"Keep the app open during large transfers; Wi-Fi is recommended."}</p></SyncSectionTitle>
    
    {native&&<>
      <p>Android background upload uses the unmetered-network constraint when Wi-Fi only is enabled.</p>
      {nativeError&&<p role="alert">Photo queue status unavailable: {nativeError}</p>}
      {nativeStatus&&["queued","staging","complete","cancelled"].includes(nativeStatus.phase)&&<div style={{padding:8,marginTop:8,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)"}}>
        <strong>Background photo upload</strong>
        <p role="status">{nativeStatus.status}</p>
        {nativeStatus.total>0&&<><p>Verified queue items: {nativeStatus.done}/{nativeStatus.total} · {mb(nativeStatus.doneBytes)} / {mb(nativeStatus.totalBytes)} staged data</p><progress style={{width:"100%"}} max={nativeStatus.total} value={nativeStatus.done}/></>}
        {queued&&<><p>Network: {nativeStatus.wifi?"Unmetered only":"Wi-Fi or mobile data"}</p><p>Estimated remaining: {eta(nativeStatus.etaSeconds)}</p><p>Android may defer work while the device is idle; estimates exclude waiting for a connection.</p><button style={button} disabled={busy||!account||account.permissionId!==nativeStatus.permission} onClick={async()=>{try{setNativeStatus(await PhotoUpload.resume({permission:account.permissionId}));}catch(e){setStatus(e.message||String(e));}}}>Retry queued upload</button></>}
        {(queued||staging)&&<button style={button} disabled={busy} onClick={async()=>{if(window.confirm("Cancel the queued upload? Already uploaded photos and all original local photos are retained.")){try{setNativeStatus(await PhotoUpload.cancel({}));}catch(e){setStatus(e.message||String(e));}}}}>Cancel background upload</button>}
      </div>}
    </>}
    {pending&&!busy&&!queued&&!staging&&<div style={{padding:8,marginTop:8,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)"}}>
      <strong>Unfinished photo exchange</strong>
      <p>Previous direction: {pending.mode==="both"?"Both ways":pending.mode==="upload"?"Upload":"Download"}. Previously saved photos are retained. Resume checks what is still missing before asking you to confirm.</p>
      <button style={button} disabled={!linked||busy||nativeBlocked} onClick={()=>run(pending.mode,pending.stores)}>Resume unfinished exchange</button>
      <button style={button} disabled={busy} onClick={()=>{if(window.confirm("Clear the unfinished exchange reminder? No photos will be deleted.")){clearPendingPhotoExchange(localStorage,account.permissionId);setStatus("Exchange reminder cleared; saved photos unchanged.");setTransfer(null);}}}>Clear reminder</button>
    </div>}
    {!linked&&<p>Connect Google Drive and link Stack sync first.</p>}
    <label style={{display:"block"}}><input type="checkbox" checked={stores.includes("photos")} disabled={busy} onChange={e=>choose("photos",e.target.checked)}/> Profile photos</label>
    <label style={{display:"block"}}><input type="checkbox" checked={stores.includes("gallery")} disabled={busy} onChange={e=>choose("gallery",e.target.checked)}/> Gallery photos</label>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("inspect")}>Full photo verification scan</button>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("upload")}>Upload missing photos</button>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("download")}>Download missing photos</button>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("both")}>Sync photos both ways</button>
    <div style={{borderTop:"1px solid var(--ft-ui-grid,#64748b)",marginTop:10,paddingTop:8}}>
      <strong>Encrypted private gallery</strong>
      <p>Separate from ordinary photos and backups. Sync here before creating a vault on another device. A PIN or passphrase is needed to view photos, not to transfer them.</p>
      <button type="button" style={button} disabled={!account||!linked||sharedBusy||busy||vaultBusy||nativeBlocked} onClick={syncVault}>{vaultBusy?"Syncing encrypted photos…":"Sync private gallery"}</button>
      {vaultStatus&&<p role="status">{vaultStatus}</p>}
      <strong>Encrypted personal calendar</strong><p>Sync before creating access on another device. If both devices edited independently, exchange stops without overwriting either copy.</p><button type="button" style={button} disabled={!account||!linked||sharedBusy||busy||vaultBusy||nativeBlocked} onClick={syncCalendarVault}>Sync encrypted calendar</button>{calendarVaultStatus&&<p role="status">{calendarVaultStatus}</p>}<strong>Encrypted blood, health & physical assessments</strong><p>These records are excluded from new ordinary backups. Use this separate encrypted sync before changing devices or clearing the app. Older backups are not removed. Manual exchange only, using a separate encrypted revision journal. On a new device sync before creating a health passphrase. If both devices have independent changes, sync stops and retains both copies. Cloud revisions remain encrypted; deleting a local result does not erase earlier cloud revisions.</p><button type="button" style={button} disabled={!account||!linked||sharedBusy||busy||vaultBusy||nativeBlocked} onClick={syncHealthVault}>Sync encrypted health records</button>{healthVaultStatus&&<p role="status">{healthVaultStatus}</p>}
    </div>
    {preview&&<div style={{padding:8,marginTop:8,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)"}}>
      <p>Device: {preview.localUnique} unique images / {preview.localRefs} associations</p>
      <p>Drive: {preview.cloudUnique} unique images / {preview.cloudRefs} associations</p>
      <p>To upload: {preview.upload.length} associations · {mb(preview.uploadBytes)} new image bytes</p>
      <p>To download: {preview.download.length} associations · {mb(preview.downloadBytes)} unique image bytes</p><p>Photo detail and tag corrections: {preview.editUpload?.length||0} to upload · {preview.editDownload?.length||0} to apply (use normal photo sync)</p>
      <p>Missing owners: {preview.missingOwners} · Unreadable local records: {preview.issues}</p>
    </div>}
    {transfer&&<div style={{padding:8,marginTop:8,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)"}}>
      <strong>{busy?"Verified transfer progress":"Last attempt progress"}</strong>
      {transfer.uploadTotal>0&&<><p>Upload: {transfer.uploadDone}/{transfer.uploadTotal} associations · {mb(transfer.uploadBytes)} / {mb(transfer.totalUploadBytes)} new image bytes verified</p><progress style={{width:"100%"}} max={transfer.uploadTotal} value={transfer.uploadDone}/>{busy&&<p>Estimated upload remaining: {eta(transfer.uploadEta)}</p>}</>}
      {transfer.downloadTotal>0&&<><p>Download: {transfer.downloadDone}/{transfer.downloadTotal} associations · {mb(transfer.downloadBytes)} / {mb(transfer.totalDownloadBytes)} unique image bytes saved</p><progress style={{width:"100%"}} max={transfer.downloadTotal} value={transfer.downloadDone}/>{busy&&<p>Estimated download remaining: {eta(transfer.downloadEta)}</p>}</>}
      <p>Counts refer to this attempt; actual network traffic may be higher.</p>
    </div>}
    {preview?.issueDetails?.length>0&&<><button style={button} disabled={busy} onClick={()=>setShowIssues(v=>!v)}>{showIssues?"Hide":"Show"} unreadable photo details</button>{showIssues&&<ul style={{overflowWrap:"anywhere"}}>{preview.issueDetails.map((issue,i)=><li key={i}>{photoIssueLabel(issue,getPeople())} · {issue.message}<div>{repairButton(issue)}</div></li>)}</ul>}</>}
    </fieldset></details>
  </div>;
}
