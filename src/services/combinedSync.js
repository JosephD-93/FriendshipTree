// Unknown network type is deliberately treated as not Wi-Fi.
export async function photoNetworkAllowed({wifiOnly=true,online=true,readNetwork}={}){
  if(!online)return false;
  if(!wifiOnly)return true;
  try{const state=await readNetwork();return state?.wifi===true&&state?.validated===true;}catch{return false;}
}
export async function runCombinedSync({syncData,syncLocations,syncPhotos,syncRecords,allowPhotos,report=()=>{},selected=["people",...(syncLocations?["maps"]:[]),"photos"],onStage=()=>{},onDone=()=>{}}){
  const chosen=new Set(selected),supported=new Set(["people","planner","wellbeing","health","nutrition","habits","adventure","journals","preferences","privateCalendar","maps","photos"]);
  if([...chosen].some(id=>!supported.has(id)))return {ok:false,message:"Unknown synchronisation category. Update the app and retry."};
  if(chosen.has("people")&&typeof syncData!=="function"||chosen.has("maps")&&typeof syncLocations!=="function"||chosen.has("photos")&&(typeof syncPhotos!=="function"||typeof allowPhotos!=="function")||[...chosen].some(id=>!["people","maps","photos"].includes(id))&&typeof syncRecords!=="function")return {ok:false,message:"A selected synchronisation category is unavailable. Nothing transferred."};
  if(!chosen.size)return {ok:false,message:"Select at least one sync category."};
  let data={ok:true};
  if(chosen.has("people")){onStage("people");report("Synchronising data…");try{data=await syncData()}catch(e){return {ok:false,message:e?.message||"People sync incomplete."}}}
  if(!data?.ok)return {ok:false,message:data?.message||"Data sync could not start."};
  if(chosen.has("people"))onDone("people");
  let recordSent=0,recordReceived=0,recordGroups=0,recordSkipped=0;const recordErrors=[];
  for(const group of ["planner","wellbeing","health","nutrition","habits","adventure","journals","preferences","privateCalendar"]){if(!chosen.has(group))continue;onStage(group);if(!syncRecords)return {ok:false,message:"Selected record exchange is unavailable"};let r;try{r=await syncRecords(group)}catch(e){r={ok:false,message:e?.message||String(e)}}recordSent+=r?.sent||0;recordReceived+=r?.received||0;recordSkipped+=r?.skipped||0;if(r?.acknowledgement?.error)recordErrors.push(group+": Device acknowledgement not saved; retry sync ("+r.acknowledgement.error+")");if(!r?.ok){recordErrors.push(group+": "+(r?.message||"Selected collection exchange incomplete."));continue;}recordGroups++;if(!r.acknowledgement?.error)onDone(group);}
  let location=null;
  if(chosen.has("maps")&&syncLocations){
    onStage("maps");
    report("Synchronising locations and offline maps…");
    try{location=await syncLocations()}catch(e){return {ok:false,dataSynced:chosen.has("people"),message:"Location sync incomplete: "+(e?.message||String(e))}}
  }
  if(chosen.has("maps")&&(!location||location.ok===false))return {ok:false,dataSynced:chosen.has("people")||recordGroups>0,dataSent:recordSent+(data.stackResult?.sent||0)+(data.detailResult?.sent||0),dataReceived:recordReceived+(data.stackResult?.received||0)+(data.detailResult?.received||0),message:"Location sync incomplete: "+(location?.message||"No completion receipt returned.")};
  if(location&&!location.disabled&&!location.bulkDeferred)onDone("maps");
  const dataSent=recordSent+(data.stackResult?.sent||0)+(data.detailResult?.sent||0)+(location?.sent||0);
  const dataReceived=recordReceived+(data.stackResult?.received||0)+(data.detailResult?.received||0)+(location?.received||0);
  const base={dataSynced:chosen.has("people")||recordGroups>0,dataSent,dataReceived,recordSkipped,...(location?{locationsSynced:!location.disabled,locationDeferred:!!location.bulkDeferred,locationDisabled:!!location.disabled,mapFilesSent:location.bulkSent||0,mapFilesReceived:location.bulkReceived||0}:{})};
  const errorNote=recordErrors.length?" Some categories need attention: "+recordErrors.join("; "):"";
  const note=location?.bulkDeferred?" Location history and maps waiting for Wi-Fi.":location?.disabled?" Location exchange not enabled.":"";
  if(!chosen.has("photos"))return {...base,ok:!recordErrors.length,message:(dataSent+dataReceived===0&&!recordErrors.length?"Up to date — no changes to transfer.":"Selected data exchange checked.")+note+errorNote};
  onStage("photos");
  let allowed;try{allowed=await allowPhotos()}catch(e){return {...base,ok:false,message:"Could not verify photo network policy: "+(e?.message||String(e))+errorNote};}
  if(!allowed)return {...base,ok:!recordErrors.length,photosDeferred:true,message:(chosen.has("people")||location?"Selected data checked. ":"")+"Photos waiting for Wi-Fi."+note+errorNote};
  report("Synchronising photos…");
  let photos;try{photos=await syncPhotos()}catch(e){return {...base,ok:false,message:"Photo sync incomplete: "+(e?.message||String(e))+errorNote};}
  if(!photos?.ok)return {...base,ok:false,message:(chosen.has("people")||location?"Selected data checked. ":"")+note+" "+(photos?.message||"Photo sync incomplete; retry.")+errorNote};
  const issues=photos.issues||0,missingOwners=photos.missingOwners||0,uploaded=photos.uploaded||0,downloaded=photos.downloaded||0;
  if(!issues&&!missingOwners)onDone("photos");
  return {...base,ok:!recordErrors.length,photosSynced:true,issues,missingOwners,uploaded,downloaded,newImages:photos.blobsUploaded||0,
    localReused:photos.localReused||0,localChecked:photos.localChecked||0,cloudReused:photos.cloudReused||0,cloudFetched:photos.cloudFetched||0,issueDetails:photos.issueDetails||[],retainedDetails:photos.retainedDetails||[],
    message:(issues||missingOwners?"Data and photo exchange finished; some photo records need attention. See Advanced photo tools.":dataSent+dataReceived+uploaded+downloaded===0?"Up to date — no changes to transfer.":"Selected synchronisation complete.")+note+errorNote};
}
export function completionLabel(result){
  if(result?.waitingForDevice)return "Waiting for other device";
  if(!result?.ok)return "Sync incomplete";
  if(result.photosDeferred||result.locationDeferred)return "Waiting · "+(result.photosDeferred&&result.locationDeferred?"maps and photos waiting":result.locationDeferred?"maps waiting":"photos waiting");
  if(result.issues||result.missingOwners)return "Sync complete · attention needed";
  if(result.locationDisabled)return "Location sharing not enabled";
  return (result.dataSent||0)+(result.dataReceived||0)+(result.uploaded||0)+(result.downloaded||0)===0?"Up to date":"Sync complete";
}
