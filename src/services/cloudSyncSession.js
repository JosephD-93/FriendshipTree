// Cooperative Drive queue for current clients. Drive listings are not an
// atomic lock: immutable revision verification remains mandatory.
import {listDriveFiles} from "./driveDownload.js";
import {getLinkedSyncScope} from "./stackDriveSync.js";
import {verifyDriveAccount} from "./migrationPreview.js";
const API="https://www.googleapis.com/drive/v3/files",PREFIX="ft-sync-session-v1-";
const TTL=180000,HEARTBEAT=25000,GUARD=10000;
const fields="id,name,parents,trashed,createdTime,modifiedTime,appProperties";
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const active=new Map();
const stamp=f=>Date.parse(f.modifiedTime);
export function liveSyncTickets(files,{folder,seed,now=Date.now(),ttl=TTL}){
 const seen=new Set(),result=[];
 for(const f of files){
  if(!f.name?.startsWith(PREFIX))continue;
  if(f.appProperties?.seed!==seed||f.appProperties?.kind!=="sync-session-v1"||!f.parents?.includes(folder)||f.trashed)continue;
  if(!f.id||f.name!==PREFIX+f.appProperties.ticket||seen.has(f.id)||!Number.isFinite(stamp(f))||!Number.isFinite(Date.parse(f.createdTime)))throw Error("Invalid shared sync ticket; retry later");
  seen.add(f.id);
  // Future timestamps are treated as active, not silently expired.
  if(now-stamp(f)<ttl)result.push(f);
 }
 return result.sort((a,b)=>Date.parse(a.createdTime)-Date.parse(b.createdTime)||a.id.localeCompare(b.id));
}
export async function acquireSyncTicket({request,cleanupRequest=request,folder,seed,automatic=false,progress=()=>{},now=()=>Date.now(),sleep=delay,uuid=()=>crypto.randomUUID(),maxWait=90000,ttl=TTL,heartbeat=HEARTBEAT,guardInterval=GUARD,settle=1200}){
 // Automatic checks must not create another waiting ticket behind an owner.
 const list=()=>listDriveFiles(request,quote(folder)+" in parents and trashed=false and name contains "+quote(PREFIX));
 if(automatic&&liveSyncTickets(await list(),{folder,seed,now:now(),ttl}).length)throw Error("Another device is synchronising; retry when finished");
 const ticket=uuid(),name=PREFIX+ticket,props={kind:"sync-session-v1",seed,ticket};
 const id=(await request(API+"/generateIds?count=1&space=drive&type=files"))?.ids?.[0];
 if(!id)throw Error("Drive could not allocate a sync ticket");
 const url=API+"/"+encodeURIComponent(id)+"?fields="+fields;
 const get=()=>request(url);
 const patch=body=>request(url,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 let closed=false,owned=false,lastBeat=0,lastCheck=0,created=false,serial=Promise.resolve();
 const valid=f=>f?.id===id&&f.name===name&&f.parents?.includes(folder)&&!f.trashed&&f.appProperties?.ticket===ticket&&f.appProperties?.seed===seed&&f.appProperties?.kind===props.kind;
 const release=async()=>{if(closed)return;closed=true;await serial.catch(()=>{});if(!created)return;try{const own=await cleanupRequest(url);if(valid(own))await cleanupRequest(url,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})});}catch{/* Expiry makes abandoned tickets nonblocking; never trash another device's ticket. */}};
 const check=async({force=false,waiting=false}={})=>{
  if(closed)throw Error("Sync session ended; retry");
  if(!force&&owned&&now()-lastCheck<guardInterval)return;
  const own=await get();
  if(!valid(own)||!Number.isFinite(stamp(own))||now()-stamp(own)>=ttl)throw Error("Shared sync ticket expired; retry safely");
  if(now()-lastBeat>=heartbeat){const renewed=await patch({appProperties:{...props,heartbeat:uuid()},modifiedTime:new Date(now()).toISOString()});if(!valid(renewed)||!Number.isFinite(stamp(renewed)))throw Error("Could not renew shared sync ticket");lastBeat=now();}
  const live=liveSyncTickets(await list(),{folder,seed,now:now(),ttl});
  if(!live.some(f=>f.id===id))throw Error("Shared sync ticket is not yet visible; retry safely");
  const first=live[0]?.id===id;
  if(!first&&!waiting)throw Error("Another device is synchronising; retry when finished");
  lastCheck=now();return first;
 };
 const serialized=opts=>{const next=serial.catch(()=>{}).then(()=>check(opts));serial=next;return next;};
 try{
  // Reserve a unique ID so an uncertain create never creates duplicate tickets.
  try{await request(API+"?fields="+fields,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,name,mimeType:"application/json",parents:[folder],appProperties:props})});}catch(e){const existing=await cleanupRequest(url).catch(()=>null);if(!valid(existing))throw e;}
  created=true;
  const start=now();lastBeat=start;
  let consecutive=0;
  for(;;){
   let first=false;
   try{first=await serialized({force:true,waiting:true});}catch(e){if(!/not yet visible/.test(e.message)||now()-start>Math.min(maxWait,10000))throw e;}
   consecutive=first?consecutive+1:0;
   if(consecutive>=2){owned=true;progress("Sync access acquired; preparing synchronisation…");break;}
   if(!first){progress("Waiting for other device to finish synchronising…");if(automatic||now()-start>=maxWait)throw Error("Another device is synchronising; retry when finished");}
   await sleep(first?settle:Math.min(3000,Math.max(100,maxWait-(now()-start))));
  }
  return {id,guard:opts=>serialized(opts),release};
 }catch(e){await release();throw e;}
}
// One session covers the complete Sync Now run, including nested people
// exchange. Foreground automatic sync uses the same queue but defers quickly.
export async function beginCoordinatedSync({request,cleanupRequest=request,storage,account,automatic=false,progress=()=>{}}){
 if(active.has(account))throw Error("Another local sync session is running");
 const marker={};active.set(account,marker);
 try{
  const verify=async()=>{if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed");};
  await verify();
  const {folderId,seedId}=await getLinkedSyncScope(request,storage,account);
  const session=await acquireSyncTicket({request,cleanupRequest,folder:folderId,seed:seedId,automatic,progress});
  marker.session=session;
  let failed=null;
  const timer=setInterval(()=>{session.guard({force:true}).catch(e=>{failed=e;});},HEARTBEAT);
  return {guard:async(force=false)=>{if(failed)throw failed;await session.guard({force});if(failed)throw failed;},release:async()=>{clearInterval(timer);try{await session.release();}finally{if(active.get(account)===marker)active.delete(account);}}};
 }catch(e){if(active.get(account)===marker)active.delete(account);throw e;}
}
export function coordinatedRequest(request,session){
 return async(url,options={})=>{
  // Check ownership before each mutation and at periodic read boundaries.
  const mutation=!!options.method&&!["GET","HEAD"].includes(String(options.method).toUpperCase());
  await session.guard(mutation);
  const result=await request(url,options);
  await session.guard();
  return result;
 };
}
