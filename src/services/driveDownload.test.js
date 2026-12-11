import test from "node:test";
import assert from "node:assert/strict";
import {listDriveFiles,validateDriveManifest,downloadDriveSnapshot} from "./driveDownload.js";
const m={format:"FriendshipTreeDriveSnapshot",version:1,driveSnapshot:{complete:true,snapshotFolderId:"folder",photosFolderId:"pics"},profilePhotoKeys:["p"],galleryPhotoKeys:["g"],counts:{profilePhotos:1,galleryPhotos:1},selection:{appData:true},localStorageData:{},nodes:[],links:[]};
test("lists every page",async()=>{let calls=0;const files=await listDriveFiles(async url=>{calls++;return new URL(url).searchParams.has("pageToken")?{files:[{id:"b"}]}:{files:[{id:"a"}],nextPageToken:"next"};},"trashed=false");assert.equal(calls,2);assert.deepEqual(files.map(x=>x.id),["a","b"]);});
test("rejects incomplete or mismatched manifests",()=>{assert.throws(()=>validateDriveManifest({...m,driveSnapshot:{...m.driveSnapshot,complete:false}},"folder"));assert.throws(()=>validateDriveManifest(m,"wrong"));assert.throws(()=>validateDriveManifest({...m,profilePhotoKeys:["p","p"]},"folder"));});
function remote(bad=false){return async url=>{const u=new URL(url);if(u.searchParams.get("alt")==="media"){const id=u.pathname.split("/").pop();return id==="manifest"?m:id==="p"?{nodeId:bad?"wrong":"p",dataUrl:"data:image/png;base64,AA"}:{key:"g",dataUrl:"data:image/png;base64,AA"};}const q=u.searchParams.get("q");return q.includes("'folder'")?{files:[{id:"pics",name:"photos"}]}:{files:[{id:"p",name:"photos-00001-p.json"},{id:"g",name:"gallery-00002-g.json"}]};};}
test("writes complete manifest only after all verified files",async()=>{const writes=[];const result=await downloadDriveSnapshot({request:remote(),snapshot:{id:"folder",manifestId:"manifest"},write:async(path)=>writes.push(path)});assert.equal(result.count,2);assert.deepEqual(writes,["manifest.json.partial","photos/photos-00001-p.json","photos/gallery-00002-g.json","manifest.json"]);});
test("wrong photo identity leaves no final manifest",async()=>{const writes=[];await assert.rejects(downloadDriveSnapshot({request:remote(true),snapshot:{id:"folder",manifestId:"manifest"},write:async path=>writes.push(path)}));assert.deepEqual(writes,["manifest.json.partial"]);});

import {createHash} from "node:crypto";
import {backupIdentity} from "./incrementalLocalBackup.js";
import {writeCloudRecovery,downloadCloudRecovery,cloudRecoveryRefs} from "./cloudRecovery.js";
import {listDriveSnapshots} from "./driveDownload.js";
function cloudHarness(){
 const files=new Map(),bodies=new Map(),writes=[],root="root",deviceId="12345678-1234-1234-1234-123456789abc";
 let next=0,reads=0;
 const folderType="application/vnd.google-apps.folder";
 const createFolder=async(name,parent,appProperties={})=>{const file={id:"id"+(++next),name,parents:[parent],mimeType:folderType,appProperties};files.set(file.id,file);return file;};
 const upload=async(name,parent,value)=>{const raw=JSON.stringify(value),file={id:"id"+(++next),name,parents:[parent],size:String(Buffer.byteLength(raw)),md5Checksum:createHash("md5").update(raw).digest("hex")};files.set(file.id,file);bodies.set(file.id,JSON.parse(raw));writes.push(name);return file;};
 const request=async(url,options={})=>{const u=new URL(url),id=u.pathname.split("/").at(-1),file=files.get(id);if(!file)throw Error("Unknown file "+id);if(options.method==="PATCH"){Object.assign(file,JSON.parse(options.body));return file;}return u.searchParams.get("alt")==="media"?JSON.parse(JSON.stringify(bodies.get(id))):{...file};};
 const listFiles=async q=>{const parent=/'([^']+)' in parents/.exec(q)?.[1],name=/name='([^']+)'/.exec(q)?.[1];return [...files.values()].filter(f=>!f.trashed&&(!parent||f.parents.includes(parent))&&(!name||f.name===name)&&(!q.includes("mimeType=")||f.mimeType===folderType));};
 const listSnapshots=async()=>[...files.values()].filter(f=>!f.trashed&&f.name.startsWith("snapshot-")).flatMap(f=>{const m=[...files.values()].find(x=>!x.trashed&&x.name==="manifest.json"&&x.parents.includes(f.id));return m?[{...f,manifestId:m.id}]:[]});
 const photo={nodeId:"a",dataUrl:"data:image/png;base64,AAE="};
 const run=async(date,tasks)=>{const identity=await backupIdentity(photo),name="photos/profile-"+identity.hash+".json";return writeCloudRecovery({request,listFiles,listSnapshots,createFolder,upload,rootId:root,deviceId,manifest:{format:"FriendshipTreeBackupPackage",version:5,appVersion:"4.5.84",sourceDevice:"Pixel 10",exportedAt:date,localStorageData:{ft_planner_tasks:tasks},nodes:[{id:"me"},{id:"a"}],links:[],dimensions:{},photoFiles:[name],galleryFiles:[],counts:{profilePhotos:1,galleryPhotos:0}},photoItems:[{name,size:identity.size}],readPhoto:async()=>{reads++;return photo;}});};
 return {files,bodies,writes,request,listFiles,listSnapshots,createFolder,upload,run,get reads(){return reads}};
}
test("managed cloud recovery reuses unchanged assets, retains previous point and restores portable package",async()=>{
 const h=cloudHarness(),old=await h.createFolder("snapshot-legacy","root",{sourceDevice:"Pixel 10"});await h.upload("manifest.json",old.id,{legacy:true});
 const sync=await h.createFolder("linked-sync","root");
 const first=await h.run("2026-12-11T12:00:00.000Z","[]");assert.equal(first.saved,5);assert.equal(h.reads,1);
 const n=h.writes.length,same=await h.run("2026-12-11T12:01:00.000Z","[]");assert.equal(same.unchanged,true);assert.equal(same.saved,0);assert.equal(h.writes.length,n);assert.equal(h.reads,1);
 const second=await h.run("2026-12-11T12:02:00.000Z",'[{"id":"a"}]');assert.equal(second.saved,1);assert.equal(second.reused,4);
 const third=await h.run("2026-12-11T12:03:00.000Z",'[{"id":"b"}]');assert.equal(third.saved,1);
 const snapshots=(await h.listSnapshots()).filter(s=>s.appProperties?.backupKind==="full-v2");assert.equal(snapshots.length,2);assert.equal(h.files.get(old.id).trashed,undefined);assert.equal(h.files.get(sync.id).trashed,undefined);
 const snapshot=snapshots.find(s=>s.appProperties.exportedAt==="2026-12-11T12:02:00.000Z");
 const manifest=h.bodies.get(snapshot.manifestId),output=new Map();
 const result=await downloadCloudRecovery({request:h.request,listFiles:h.listFiles,snapshot,manifest,write:async(path,value)=>output.set(path,value)});
 assert.equal(result.count,1);assert.equal(result.manifest.format,"FriendshipTreeBackupPackage");assert.equal(result.manifest.localStorageData.ft_planner_tasks,'[{"id":"a"}]');assert.equal(result.manifest.incrementalRecovery,undefined);assert.ok(output.has(result.manifest.photoFiles[0]));
});
test("cloud download blocks missing or modified assets and never exposes final manifest",async()=>{
 const h=cloudHarness();await h.run("2026-12-11T12:00:00.000Z","[]");
 const [snapshot]=await h.listSnapshots(),manifest=h.bodies.get(snapshot.manifestId),refs=cloudRecoveryRefs(manifest,snapshot.id);
 const ref=[...refs.values()][0];h.files.get(ref.id).md5Checksum="0".repeat(32);
 const writes=[];await assert.rejects(downloadCloudRecovery({request:h.request,listFiles:h.listFiles,snapshot,manifest,write:async path=>writes.push(path)}),/missing or changed/);
 assert.ok(!writes.includes("manifest.json"));
});
test("Drive catalogue batches manifest metadata and lists both old and managed recovery roots",async()=>{
 const queries=[];
 const result=await listDriveSnapshots(async url=>{const q=new URL(url).searchParams.get("q");queries.push(q);if(q.includes("name='FriendshipTree Sync'"))return {files:[{id:"old"},{id:"new"}]};if(q.includes("'old' in parents"))return {files:[{id:"a",name:"snapshot-auto-2026-11-29T07-26-00-123Z"}]};if(q.includes("'new' in parents"))return {files:[{id:"b",name:"snapshot-2026-12-11T07-26-00-123Z-full-v2"}]};return {files:[{id:"ma",parents:["a"]},{id:"mb",parents:["b"]}]};});
 assert.deepEqual(result.map(x=>x.id),["b","a"]);assert.equal(queries.length,4);
});
