import {listDriveFiles} from "./driveDownload.js";
import {getLinkedStackJournal,reserve} from "./stackDriveSync.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {withSyncLock} from "./syncLock.js";
import {getVaultConfig,installVaultConfig,getVaultIds,getVaultRecord,storeVaultRecord,validateVaultConfig,validateVaultRecord,sameVaultValue} from "./privateVault.js";
const API="https://www.googleapis.com/drive/v3/files",FOLDER="application/vnd.google-apps.folder",NAME="Encrypted Private Gallery v1",CONFIG="vault-config-v1.json";
const q=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const name=id=>"private-"+id+".json";
const idFrom=n=>/^private-([0-9a-f-]{36})\.json$/.exec(n)?.[1];
const get=(request,id)=>request(API+"/"+encodeURIComponent(id)+"?alt=media");
const local={getVaultConfig,installVaultConfig,getVaultIds,getVaultRecord,storeVaultRecord};
export async function exchangePrivateVault(args){return withSyncLock(args.account,()=>runPrivateVaultExchange(args))}
export async function runPrivateVaultExchange({request,uploadNamed,storage,account,assertSafe=()=>{},progress=()=>{},repo=local,verify=verifyDriveAccount,linked=getLinkedStackJournal}){
  const safe=async()=>{assertSafe();if((await verify(request)).permissionId!==account)throw Error("Google account changed");assertSafe()};
  await safe();
  const {folderId}=await linked(request,storage,account);
  const find=()=>listDriveFiles(request,q(folderId)+" in parents and trashed=false and name="+q(NAME)+" and mimeType="+q(FOLDER));
  let folders=await find(),config=await repo.getVaultConfig();
  if(!folders.length&&!config)return {uploaded:0,downloaded:0,configured:false};
  if(!folders.length){await safe();await request(API+"?fields=id",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:NAME,mimeType:FOLDER,parents:[folderId]})});folders=await find()}
  if(folders.length!==1)throw Error("Private gallery folder is missing or ambiguous; nothing overwritten");
  const parent=folders[0].id;
  const list=async()=>{
    const files=await listDriveFiles(request,q(parent)+" in parents and trashed=false"),index=new Map();
    for(const f of files){if(f.name!==CONFIG&&!idFrom(f.name))continue;if(index.has(f.name))throw Error("Duplicate private gallery file; resolve conflict before syncing");index.set(f.name,f.id)}
    return index;
  };
  let index=await list();
  const write=async(n,value)=>{
    await safe();const key="friendshiptree_vault_pending_v1:"+account+":"+parent+":"+n;
    let id=storage.getItem(key);if(!id){id=(await reserve(request,null)).id;storage.setItem(key,id)}
    let existing;try{existing=await get(request,id)}catch{}
    if(existing!==undefined&&existing!==null&&!sameVaultValue(existing,value))throw Error("Reserved encrypted file has different content");
    let failure;if(existing===undefined||existing===null){try{await uploadNamed(n,parent,value,id)}catch(e){failure=e}}
    const verified=await get(request,id).catch(()=>{throw failure||Error("Encrypted upload could not be verified")});
    if(!sameVaultValue(verified,value))throw Error("Encrypted upload differs; no local photo changed");
    storage.removeItem(key);index.set(n,id);
  };
  if(index.has(CONFIG)){
    const cloud=validateVaultConfig(await get(request,index.get(CONFIG)));
    if(config&&!sameVaultValue(config,cloud))throw Error("Different private galleries on these devices. Neither will be overwritten.");
    if(!config){await safe();await repo.installVaultConfig(cloud);config=cloud}
  }else{
    if(index.size)throw Error("Encrypted photos have no vault configuration; no changes made");
    if(!config)return {uploaded:0,downloaded:0,configured:false};
    validateVaultConfig(config);await write(CONFIG,config);
    index=await list();
    if(!index.has(CONFIG)||!sameVaultValue(await get(request,index.get(CONFIG)),config))throw Error("Private gallery configuration could not be verified");
  }
  let uploaded=0,downloaded=0;
  const ids=new Set(await repo.getVaultIds());
  for(const [n,id] of index){
    const photoId=idFrom(n);if(!photoId||ids.has(photoId))continue;
    await safe();progress("Downloading encrypted private photo "+(downloaded+1));
    const record=validateVaultRecord(await get(request,id),config.vaultId);
    if(record.id!==photoId)throw Error("Encrypted photo filename mismatch");
    await safe();await repo.storeVaultRecord(record);downloaded++;
  }
  for(const id of ids){
    if(index.has(name(id)))continue;
    const record=validateVaultRecord(await repo.getVaultRecord(id),config.vaultId);
    progress("Uploading encrypted private photo "+(uploaded+1));
    await write(name(id),record);uploaded++;
  }
  await safe();
  return {uploaded,downloaded,configured:true};
}
