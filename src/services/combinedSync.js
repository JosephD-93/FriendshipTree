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
  if(!await allowPhotos())return {ok:true,photosDeferred:true,message:"Data synced. Photos waiting for Wi-Fi."};
  report("Synchronising photos…");
  const photos=await syncPhotos();
  if(!photos?.ok)return {ok:false,dataSynced:true,message:"Data synced. "+(photos?.message||"Photo sync incomplete; retry.")};
  return {ok:true,issues:photos.issues||0,missingOwners:photos.missingOwners||0,message:photos.issues||photos.missingOwners?"Data and photo exchange finished; some photo records need attention. See Advanced photo tools.":"Data and photo exchange complete."};
}
