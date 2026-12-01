// Unknown network type is deliberately treated as not Wi-Fi.
export async function photoNetworkAllowed({wifiOnly=true,online=true,readNetwork}={}){
  if(!online)return false;
  if(!wifiOnly)return true;
  try{const state=await readNetwork();return state?.wifi===true&&state?.validated===true;}catch{return false;}
}
export async function runCombinedSync({syncData,syncPhotos,allowPhotos,report=()=>{}}){
  report("Synchronising data…");
  const data=await syncData();
  if(!data?.ok)return {ok:false,message:data?.message||"Data sync could not start."};
  const dataSent=(data.stackResult?.sent||0)+(data.detailResult?.sent||0);
  const dataReceived=(data.stackResult?.received||0)+(data.detailResult?.received||0);
  const base={dataSynced:true,dataSent,dataReceived};
  if(!await allowPhotos())return {...base,ok:true,photosDeferred:true,message:"Data synced. Photos waiting for Wi-Fi."};
  report("Synchronising photos…");
  const photos=await syncPhotos();
  if(!photos?.ok)return {...base,ok:false,message:"Data synced. "+(photos?.message||"Photo sync incomplete; retry.")};
  const issues=photos.issues||0,missingOwners=photos.missingOwners||0,uploaded=photos.uploaded||0,downloaded=photos.downloaded||0;
  return {...base,ok:true,photosSynced:true,issues,missingOwners,uploaded,downloaded,newImages:photos.blobsUploaded||0,
    localReused:photos.localReused||0,localChecked:photos.localChecked||0,cloudReused:photos.cloudReused||0,cloudFetched:photos.cloudFetched||0,
    message:issues||missingOwners?"Data and photo exchange finished; some photo records need attention. See Advanced photo tools.":dataSent+dataReceived+uploaded+downloaded===0?"Up to date — no changes to transfer.":"Data and photo exchange complete."};
}
export function completionLabel(result){
  if(!result?.ok)return "Sync incomplete";
  if(result.photosDeferred)return "Data synced · photos waiting";
  if(result.issues||result.missingOwners)return "Sync finished · attention needed";
  return result.dataSent+result.dataReceived+result.uploaded+result.downloaded===0?"Up to date":"Sync complete";
}
