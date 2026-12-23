import {Capacitor,CapacitorHttp} from "@capacitor/core";
import {PACK_ATTRIBUTION} from "./bodyparts3dPack.js";
export const RENDERED_PACK_URL="https://github.com/JosephD-93/FriendshipTree/releases/download/bodyparts2d-chest-v1/bodyparts2d-chest-v1.json.gz";
export const RENDERED_VIEWS=[["front","Front"],["back","Back"],["sideA","Side 1"],["sideB","Side 2"],["oblique","Oblique"]];
export const RENDERED_ROLES=["bone","pecClav","pecStern","deltFront","deltSide","deltRear","pecMinor","serratus","trapLower","trapMiddle","trapUpper","rhomboids"];
const DEEP=new Set(["pecMinor","serratus","rhomboids"]);
const MAX=25*1024*1024,EXPANDED=40*1024*1024,DB="ft_optional_rendered_anatomy",STORE="packs",KEY="chest-v1";
function validPng(s,w,h){
 if(typeof s!=="string"||s.length<44||s.length>3*1024*1024||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return false;
 try{const b=atob(s.slice(0,44));const u=i=>((b.charCodeAt(i)*16777216)+(b.charCodeAt(i+1)<<16)+(b.charCodeAt(i+2)<<8)+b.charCodeAt(i+3));return b.slice(0,8)==="\x89PNG\r\n\x1a\n"&&b.slice(12,16)==="IHDR"&&u(16)===w&&u(20)===h;}catch{return false;}
}
export function validateRenderedPack(p){
 if(!p||p.schema!==1||p.source!=="BodyParts3D 4.0"||p.region!=="chest-shoulders"||p.attribution!==PACK_ATTRIBUTION||p.width!==640||p.height!==640||!Array.isArray(p.views)||p.views.length!==RENDERED_VIEWS.length)throw Error("Unsupported rendered anatomy package");
 const seen=new Set();
 for(const view of p.views){
  if(!view||!RENDERED_VIEWS.some(([id])=>id===view.id)||seen.has(view.id)||!Array.isArray(view.layers)||view.layers.length!==RENDERED_ROLES.length||view.layers[0]?.role!=="bone")throw Error("Invalid anatomy view");
  seen.add(view.id);const roles=new Set();
  for(const layer of view.layers){
   if(!layer||!RENDERED_ROLES.includes(layer.role)||roles.has(layer.role)||![layer.x,layer.y,layer.w,layer.h].every(Number.isInteger)||layer.x<0||layer.y<0||layer.w<=0||layer.h<=0||layer.x+layer.w>p.width||layer.y+layer.h>p.height||!validPng(layer.image,layer.w,layer.h)||!validPng(layer.edge,layer.w,layer.h))throw Error("Invalid rendered muscle layer");
   roles.add(layer.role);
  }
 }
 return p;
}
export function preferredRenderedView(headBand){
 const front=["pecClav","pecStern","deltFront","pecMinor","serratus"].reduce((n,id)=>n+(headBand(id)||0),0),back=["deltRear","trapUpper","trapMiddle","trapLower","rhomboids"].reduce((n,id)=>n+(headBand(id)||0),0);
 return back>front?"back":"front";
}
export function renderedLayers(view,{bones=true,depth="all",isolate=null}={}){
 return view.layers.filter(l=>l.role==="bone"?bones:isolate?l.role===isolate:depth==="all"||depth==="deep"&&DEEP.has(l.role)||depth==="outer"&&!DEEP.has(l.role));
}
export async function decodeRenderedPack(blob){
 if(!(blob instanceof Blob)||!blob.size||blob.size>MAX)throw Error("Invalid or oversized anatomy file");
 if(typeof DecompressionStream==="undefined")throw Error("This device cannot unpack anatomy data");
 const reader=blob.stream().pipeThrough(new DecompressionStream("gzip")).getReader();let size=0,parts=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>EXPANDED)throw Error("Anatomy file exceeds expanded size limit");parts.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return validateRenderedPack(JSON.parse(await new Blob(parts).text()));
}
async function access(mode,fn){
 const db=await new Promise((ok,fail)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)});
 try{return await new Promise((ok,fail)=>{const tx=db.transaction(STORE,mode),req=fn(tx.objectStore(STORE));tx.oncomplete=()=>ok(req.result);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error||Error("Storage cancelled"));})}finally{db.close()}
}
export const storedRenderedPack=()=>access("readonly",s=>s.get(KEY));
export const removeRenderedPack=()=>access("readwrite",s=>s.delete(KEY));
export async function installRenderedPack(blob){const p=await decodeRenderedPack(blob);await access("readwrite",s=>s.put(blob,KEY));return p;}
export function nativeAnatomyBlob(response){
 if(response?.status!==200)throw Error("Anatomy download failed (HTTP "+(response?.status??"unknown")+")");
 if(typeof response.data!=="string"||response.data.length>Math.ceil(MAX/3)*4+MAX/10)throw Error("Invalid or oversized native anatomy response");
 const encoded=response.data.replace(/\s/g,"");
 if(!encoded||encoded.length>Math.ceil(MAX/3)*4||encoded.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error("Invalid anatomy download encoding");
 const raw=atob(encoded);
 if(raw.length<18||raw.length>MAX||raw.charCodeAt(0)!==31||raw.charCodeAt(1)!==139||raw.charCodeAt(2)!==8)throw Error("Downloaded file is not a supported gzip anatomy pack");
 const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 return new Blob([bytes],{type:"application/gzip"});
}
export async function downloadRenderedPack(signal,progress=()=>{},{native=Capacitor.isNativePlatform(),request=options=>CapacitorHttp.get(options),fetcher=globalThis.fetch}={}){
 if(signal?.aborted)throw new DOMException("Download cancelled","AbortError");
 if(native){
  // GitHub release redirects need not allow the Android WebView origin.
  // Call native HTTP only here: don't globally patch fetch or affect sync.
  progress(0,0);
  const response=await request({url:RENDERED_PACK_URL,responseType:"arraybuffer",connectTimeout:15000,readTimeout:45000,headers:{Accept:"application/octet-stream","Accept-Encoding":"identity"}});
  if(signal?.aborted)throw new DOMException("Download cancelled","AbortError");
  const blob=nativeAnatomyBlob(response);progress(blob.size,blob.size);return blob;
 }
 const res=await fetcher(RENDERED_PACK_URL,{signal,cache:"no-store"});if(!res.ok||!res.body)throw Error("Rendered anatomy pack unavailable ("+res.status+")");
 const total=Number(res.headers.get("content-length"))||0;if(total>MAX)throw Error("Anatomy download exceeds size limit");
 const reader=res.body.getReader();let size=0,parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX)throw Error("Anatomy download exceeds size limit");parts.push(value);progress(size,total)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return new Blob(parts,{type:"application/gzip"});
}
