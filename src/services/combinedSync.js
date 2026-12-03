// Unknown network type is deliberately treated as not Wi-Fi.
export async function photoNetworkAllowed({wifiOnly=true,online=true,readNetwork}={}){
  if(!online)return false;
  if(!wifiOnly)return true;
  try{const state=await readNetwork();return state?.wifi===true&&state?.validated===true;}catch{return false;}
}
export async function runCombinedSync({syncData,syncLocations,syncPhotos,allowPhotos,report=()=>{}}){
  report("Synchronising data…");
  const data=await syncData();
  if(!data?.ok)return {ok:false,message:data?.message||"Data sync could not start."};
  let location=null;
  if(syncLocations){
    report("Synchronising locations and offline maps…");
    try{location=await syncLocations()}catch(e){return {ok:false,dataSynced:true,message:"Profile data synced. Location sync incomplete: "+(e?.message||String(e))}}
  }
  const dataSent=(data.stackResult?.sent||0)+(data.detailResult?.sent||0)+(location?.sent||0);
  const dataReceived=(data.stackResult?.received||0)+(data.detailResult?.received||0)+(location?.received||0);
  const base={dataSynced:true,dataSent,dataReceived,...(location?{locationsSynced:!location.disabled,locationDeferred:!!location.bulkDeferred,locationDisabled:!!location.disabled,mapFilesSent:location.bulkSent||0,mapFilesReceived:location.bulkReceived||0}:{})};
  const note=location?.bulkDeferred?" Location history and maps waiting for Wi-Fi.":location?.disabled?" Location exchange not enabled.":"";
  if(!await allowPhotos())return {...base,ok:true,photosDeferred:true,message:"Data synced. Photos waiting for Wi-Fi."+note};
  report("Synchronising photos…");
  const photos=await syncPhotos();
  if(!photos?.ok)return {...base,ok:false,message:"Data synced."+note+" "+(photos?.message||"Photo sync incomplete; retry.")};
  const issues=photos.issues||0,missingOwners=photos.missingOwners||0,uploaded=photos.uploaded||0,downloaded=photos.downloaded||0;
  return {...base,ok:true,photosSynced:true,issues,missingOwners,uploaded,downloaded,newImages:photos.blobsUploaded||0,
    localReused:photos.localReused||0,localChecked:photos.localChecked||0,cloudReused:photos.cloudReused||0,cloudFetched:photos.cloudFetched||0,
    message:(issues||missingOwners?"Data and photo exchange finished; some photo records need attention. See Advanced photo tools.":dataSent+dataReceived+uploaded+downloaded===0?"Up to date — no changes to transfer.":"Data and photo exchange complete.")+note};
}
export function completionLabel(result){
  if(!result?.ok)return "Sync incomplete";
  if(result.photosDeferred||result.locationDeferred)return "Data synced · "+(result.photosDeferred&&result.locationDeferred?"maps and photos waiting":result.locationDeferred?"maps waiting":"photos waiting");
  if(result.issues||result.missingOwners)return "Sync finished · attention needed";
  if(result.locationDisabled)return "Data synced · locations not enabled";
  return result.dataSent+result.dataReceived+result.uploaded+result.downloaded===0?"Up to date":"Sync complete";
}
