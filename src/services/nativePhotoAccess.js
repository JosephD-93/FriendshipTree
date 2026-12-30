import {Capacitor,registerPlugin} from "@capacitor/core";
import {fingerprintPhoto} from "./photoInventory.js";
import {isRedactedPhoto} from "./privacyPhotoRedaction.js";
const NativePhotoLibrary=registerPlugin("NativePhotoLibrary");
export const NATIVE_READS_KEY="friendshiptree_native_photo_reads_v1";
export function nativePhotoAvailable(){return Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("NativePhotoLibrary");}
export function preferNativePhotoReads(storage=globalThis.localStorage){try{return storage?.getItem(NATIVE_READS_KEY)!=="off";}catch{return true;}}
export function setNativePhotoReads(enabled,storage=globalThis.localStorage){storage?.setItem(NATIVE_READS_KEY,enabled?"on":"off");}
export function createNativePhotoAccess({native,available=()=>true,prefer=()=>true,onError=()=>{}}){
  async function save(record){
    if(!available()||!record?.dataUrl||isRedactedPhoto("gallery",record.key))return record;
    try{
      const fp=await fingerprintPhoto(record.dataUrl);
      const result=await native.storeBlob({...fp,dataUrl:record.dataUrl});
      if(!result?.verified)throw Error("Native image not verified");
    }catch(e){onError(e);}
    // Legacy remains the authoritative record and safety copy during the pilot.
    return record;
  }
  async function read(record){
    if(!available()||!prefer()||!record?.dataUrl||isRedactedPhoto("gallery",record.key))return record;
    try{
      // Content identity comes from the CURRENT legacy record, never from an
      // older migration snapshot or the record key alone.
      const fp=await fingerprintPhoto(record.dataUrl);
      const result=await native.readBlob(fp);
      if(!result?.found)return record;
      const actual=await fingerprintPhoto(result.dataUrl);
      if(actual.id!==fp.id||actual.mime!==fp.mime||actual.bytes!==fp.bytes)throw Error("Native image verification failed");
      return {...record,dataUrl:result.dataUrl};
    }catch(e){onError(e);return record;}
  }
  async function readMany(records){
    const result=[];
    for(const record of records)result.push(await read(record));
    return result;
  }
  return {read,readMany,save};
}
const access=createNativePhotoAccess({native:NativePhotoLibrary,available:nativePhotoAvailable,prefer:preferNativePhotoReads,onError:e=>console.warn("Native photo access; using original record:",e?.message||String(e))});
export const saveNativePhoto=access.save;
export const readNativePhoto=access.read;
export const readNativePhotos=access.readMany;
export async function purgeNativeJournalPhoto(key,id){if(!nativePhotoAvailable())return {verified:true,unsupported:true};const result=await NativePhotoLibrary.purgeGalleryPhoto({key,id});if(!result?.verified)throw Error("Native photo cleanup not verified.");return result;}
export function photoIssueLabel(issue,nodes=[]){
  const key=String(issue.key||"");
  const direct=nodes.find(n=>n?.id===key);
  const owner=issue.store==="photos"?direct||nodes.find(n=>n?.id===key.replace(/_photo_\d+$/,"")):nodes.filter(n=>n?.id&&key.startsWith(n.id+"_")).sort((a,b)=>b.id.length-a.id.length)[0];
  const slot=issue.store==="photos"?key.match(/_photo_(\d+)$/):null;
  const label=owner?.label||owner?.name||"Unknown person";
  return label+" · "+(issue.store==="photos"?(slot?"Profile photo "+(Number(slot[1])+1):"Profile photo"):"Gallery photo");
}
