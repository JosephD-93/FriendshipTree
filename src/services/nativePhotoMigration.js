import {fingerprintPhoto} from "./photoInventory.js";
const read=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error("Photo database read failed"));});
const stores=["photos","gallery"];
const keys=(db,store)=>read(db.transaction(store,"readonly").objectStore(store).getAllKeys());
const get=(db,store,key)=>read(db.transaction(store,"readonly").objectStore(store).get(key));
function metadata(record){const {dataUrl,...rest}=record;return JSON.stringify(rest);}
async function inventory(db){
  const result=[];
  for(const store of stores)for(const key of await keys(db,store))result.push({store,key});
  return result;
}
export async function migrateNativePhotos({db,native,progress=()=>{},assertSafe=()=>{}}){
  assertSafe();
  const entries=await inventory(db);
  const {session}=await native.begin({expected:entries.length});
  const verified=[],issues=[],seen=new Set();
  let done=0;
  for(const {store,key} of entries){
    assertSafe();
    const record=await get(db,store,key);
    let fp,meta;
    try{
      if(typeof key!=="string"||!key||key.length>500||record?.[store==="photos"?"nodeId":"key"]!==key)throw Error("Invalid or missing photo record");
      fp=await fingerprintPhoto(record.dataUrl);meta=metadata(record);
    }catch(e){issues.push({store,key:String(key),message:e.message});progress(++done,entries.length,"Copying");continue;}
    const result=await native.stage({session,store,key,...fp,metadata:meta,...seen.has(fp.id)?{}:{dataUrl:record.dataUrl}});
    if(!result?.verified)throw Error("Native photo was not verified");
    seen.add(fp.id);verified.push({store,key,fp,meta});
    progress(++done,entries.length,"Copying");
  }
  // Confirm the source did not change during the foreground copy.
  const current=await inventory(db);
  if(JSON.stringify(current)!==JSON.stringify(entries))throw Error("Photo records changed during migration; retry");
  for(const [i,entry] of verified.entries()){
    assertSafe();
    const record=await get(db,entry.store,entry.key);
    const fp=await fingerprintPhoto(record?.dataUrl);
    if(fp.id!==entry.fp.id||fp.mime!==entry.fp.mime||fp.bytes!==entry.fp.bytes||metadata(record)!==entry.meta)throw Error("Photo changed during migration; retry");
    progress(i+1,verified.length,"Rechecking source");
  }
  assertSafe();
  const result=await native.commit({session,issues:issues.length});
  return {result,issues};
}
