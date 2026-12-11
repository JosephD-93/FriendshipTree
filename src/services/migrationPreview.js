import {newestBackupFirst} from "./backupLabels.js";
import {listDriveFiles,validateDriveManifest} from "./driveDownload.js";
const API="https://www.googleapis.com/drive/v3/files";
const FOLDER="application/vnd.google-apps.folder";
const child=id=>"'"+String(id).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"' in parents and trashed=false";
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const validCount=v=>Number.isSafeInteger(v)&&v>=0;
export async function verifyDriveAccount(request){
  const info=await request("https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress)");
  const u=info?.user;
  if(typeof u?.permissionId!=="string"||!u.permissionId||typeof u.emailAddress!=="string"||!u.emailAddress)throw new Error("Google Drive account could not be verified");
  return {email:u.emailAddress,permissionId:u.permissionId};
}
export async function discoverMigrationBackups(request){
  const roots=await listDriveFiles(request,"(name='FriendshipTree Sync' or name='FriendshipTree Backups') and mimeType='"+FOLDER+"' and trashed=false");
  const candidates=new Map();
  for(const root of roots){
    const folders=await listDriveFiles(request,child(root.id)+" and mimeType='"+FOLDER+"'");
    for(const f of folders){
      if(!f.name?.startsWith("snapshot-")&&!f.name?.startsWith("friendshiptree-auto-"))continue;
      candidates.set(f.id,{id:f.id,name:f.name,root:root.name,createdTime:f.createdTime,appProperties:f.appProperties});
    }
  }
  return {visibleRoots:roots.map(r=>r.name),candidates:[...candidates.values()].sort(newestBackupFirst)};
}
export function summariseMigrationManifest(m,folderId){
  if(!object(m)||!object(m.localStorageData)||!Array.isArray(m.nodes)||!Array.isArray(m.links)||!object(m.dimensions))throw new Error("Invalid backup record structure");
  let kind,appData,paths=null;
  if(m.format==="FriendshipTreeBackupPackage"&&m.version===5){
    const shared=m.incrementalRecovery?.version===1||m.incrementalRecovery?.version===2;
    if(shared&&m.incrementalRecovery.assetFolder!=="incremental-assets/photos")throw Error("Invalid shared photo folder");
    kind=shared?"Shared recovery point":"Legacy package";appData=true;
    const groups=[["photoFiles","profilePhotos","profile"],["galleryFiles","galleryPhotos","gallery"]];
    paths=[];
    for(const [field,count,prefix] of groups){
      const files=m[field];
      if(!Array.isArray(files)||!validCount(m.counts?.[count])||files.length!==m.counts[count]||new Set(files).size!==files.length||files.some(f=>typeof f!=="string"||!new RegExp(shared?"^photos/"+prefix+"-[a-f0-9]{64}\\.json$":"^photos/"+prefix+"-\\d+-[A-Za-z0-9._-]*\\.json$").test(f)))throw new Error("Invalid legacy photo index: "+field);
      paths.push(...files);
    }
  }else if(m.format==="FriendshipTreeDriveSnapshot"&&m.version===1){
    const expected=folderId??m.driveSnapshot?.snapshotFolderId;
    if(typeof expected!=="string"||!expected)throw new Error("Missing snapshot folder ID");
    validateDriveManifest(m,expected);
    kind=m.automatic?"Automatic records only":"Drive snapshot";appData=m.selection.appData;
  }else throw new Error("Unsupported manifest format");
  const nodeIds=m.nodes.map(n=>n?.id);
  if(nodeIds.some(id=>typeof id!=="string"||!id)||new Set(nodeIds).size!==nodeIds.length)throw new Error("Missing or duplicate node IDs");
  return {kind,appData,appVersion:typeof m.appVersion==="string"?m.appVersion:"Unknown",exportedAt:typeof m.exportedAt==="string"?m.exportedAt:null,sourceDevice:m.sourceDevice,nodes:m.nodes.length,people:m.nodes.filter(n=>n.type==="friend"||n.id==="me").length,links:m.links.length,profilePhotos:m.counts.profilePhotos,galleryPhotos:m.counts.galleryPhotos,nodeIds,paths};
}
export async function inspectMigrationBackup(request,candidate){
  const files=await listDriveFiles(request,child(candidate.id));
  const manifests=files.filter(f=>f.name==="manifest.json");
  if(manifests.length!==1)throw new Error("No unique completed manifest; backup may be incomplete");
  const m=await request(API+"/"+encodeURIComponent(manifests[0].id)+"?alt=media");
  const summary=summariseMigrationManifest(m,candidate.id);
  const folders=files.filter(f=>f.name==="photos"&&f.mimeType===FOLDER);
  if(folders.length!==1)throw new Error("Missing or duplicate photos folder");
  if(!summary.paths&&folders[0].id!==m.driveSnapshot.photosFolderId)throw new Error("Photo folder ID mismatch");
  const photos=await listDriveFiles(request,child(folders[0].id));
  const names=photos.map(f=>f.name);
  if(names.length!==summary.profilePhotos+summary.galleryPhotos||new Set(names).size!==names.length||photos.some(f=>f.mimeType===FOLDER))throw new Error("Photo listing count mismatch");
  if(summary.paths&&summary.paths.some(p=>!names.includes(p.slice("photos/".length))))throw new Error("Photo filenames do not match manifest");
  if(!summary.paths){
    const profiles=names.filter(n=>/^photos-\d+-[A-Za-z0-9._-]*\.json$/.test(n));
    const gallery=names.filter(n=>/^gallery-\d+-[A-Za-z0-9._-]*\.json$/.test(n));
    if(profiles.length!==summary.profilePhotos||gallery.length!==summary.galleryPhotos)throw new Error("Photo listing type mismatch");
  }
  return {...summary,listingChecked:true};
}
export function compareNodeInventory(localIds,summary){
  if(!summary.appData)return null;
  const a=new Set(localIds),b=new Set(summary.nodeIds);
  return {localOnly:[...a].filter(id=>!b.has(id)).length,backupOnly:[...b].filter(id=>!a.has(id)).length,shared:[...a].filter(id=>b.has(id)).length};
}
