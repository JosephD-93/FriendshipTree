import {Capacitor,CapacitorHttp} from "@capacitor/core";
import {PACK_ATTRIBUTION} from "./bodyparts3dPack.js";
export const RENDERED_PACK_URL="https://github.com/JosephD-93/FriendshipTree/releases/download/bodyparts2d-chest-v1/bodyparts2d-chest-v1.json.gz";
export const FULL_BODY_PACK_URL="https://github.com/JosephD-93/FriendshipTree/releases/download/bodyparts2d-full-body-v1/bodyparts2d-full-body-v1.json.gz";
export const RENDERED_VIEWS=[["front","Front"],["back","Back"],["sideA","Side 1"],["sideB","Side 2"],["oblique","Oblique"]];
export const RENDERED_ROLES=["bone","pecClav","pecStern","deltFront","deltSide","deltRear","pecMinor","serratus","trapLower","trapMiddle","trapUpper","rhomboids"];
export const HIGH_RES_PACK_URL="https://github.com/JosephD-93/FriendshipTree/releases/download/bodyparts2d-full-body-v2/bodyparts2d-full-body-v2.json.gz";
export const COMPLETE_PACK_URL="https://github.com/JosephD-93/FriendshipTree/releases/download/bodyparts2d-full-body-v3/bodyparts2d-full-body-v3.json.gz";
export const ECORCHE_REVISION="320805e06aee51e2e6f6b22533eb2a59d43f2d4d";
export const ECORCHE_ATTRIBUTION="Écorché (Charleeh), derived from BodyParts3D © The Database Center for Life Science and Z-Anatomy by Gauthier Kervyn, via BodyExplorer by Johan Bellander; CC BY-SA 4.0";
export const FULL_BODY_VIEWS=[...RENDERED_VIEWS,["obliqueBack","Rear oblique"]];
export const REQUIRED_FULL_ROLES=[...RENDERED_ROLES,"gluteMax","gluteMed","gluteMin","rectFem","vastLat","vastMed","vastInt","bfLong","bfShort","semiT","semiM","gastMed","gastLat","soleus","tibAnt"];
export const FULL_BODY_ROLES=[...REQUIRED_FULL_ROLES,"lats","teresMajor","erectors","multifidus","supra","infra","teresMinor","subscap","biLong","biShort","brachialis","brachioradialis","triLong","triLateral","triMedial","grip","wristFlex","wristExt","rectus","oblique","internalOblique","transverse","addLong","addMagnus","addBrevis","gracilis","iliopsoas","sartorius"];
const DEEP=new Set(["pecMinor","serratus","rhomboids","gluteMin","vastInt","bfShort","semiM","soleus","multifidus","supra","subscap","brachialis","triMedial","internalOblique","transverse","addBrevis","iliopsoas"]);
export const isFullBodyPack=p=>p?.schema===2||p?.schema===3||p?.schema===4;
export const viewsForPack=p=>isFullBodyPack(p)?FULL_BODY_VIEWS:RENDERED_VIEWS;
export const rolesForPack=p=>isFullBodyPack(p)?p.roles:RENDERED_ROLES;
const MAX=25*1024*1024,EXPANDED=40*1024*1024,DB="ft_optional_rendered_anatomy",STORE="packs",KEY="chest-v1";
function validPng(s,w,h){
 if(typeof s!=="string"||s.length<44||s.length>3*1024*1024||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return false;
 try{const b=atob(s.slice(0,44));const u=i=>((b.charCodeAt(i)*16777216)+(b.charCodeAt(i+1)<<16)+(b.charCodeAt(i+2)<<8)+b.charCodeAt(i+3));return b.slice(0,8)==="\x89PNG\r\n\x1a\n"&&b.slice(12,16)==="IHDR"&&u(16)===w&&u(20)===h;}catch{return false;}
}
export function validateRenderedPack(p){
 const complete=p?.schema===4;
 if(!p||(complete?(p.source!=="BodyParts3D 4.0 + Ecorche"||p.attribution!==ECORCHE_ATTRIBUTION||p.licence!=="CC BY-SA 4.0"||p.ecorcheRevision!==ECORCHE_REVISION):(p.source!=="BodyParts3D 4.0"||p.attribution!==PACK_ATTRIBUTION)))throw Error("Unsupported rendered anatomy package");
 const full=isFullBodyPack(p),resolution=p.schema>=3?1920:960,viewList=full?FULL_BODY_VIEWS:RENDERED_VIEWS,roles=full?p.roles:RENDERED_ROLES;
 if(full){
  if(p.region!=="full-body"||p.width!==resolution||p.height!==resolution||!Array.isArray(roles)||roles.length>FULL_BODY_ROLES.length||new Set(roles).size!==roles.length||roles.some(r=>!FULL_BODY_ROLES.includes(r))||REQUIRED_FULL_ROLES.some(r=>!roles.includes(r)))throw Error("Incomplete full-body anatomy");
  if(!Array.isArray(p.missingRoles)||new Set(p.missingRoles).size!==p.missingRoles.length||p.missingRoles.some(r=>!FULL_BODY_ROLES.includes(r)||roles.includes(r))||FULL_BODY_ROLES.some(r=>!roles.includes(r)&&!p.missingRoles.includes(r)))throw Error("Invalid anatomy coverage");
  if(complete&&(roles.length!==FULL_BODY_ROLES.length||p.missingRoles.length))throw Error("Complete anatomy requires all muscle roles");
  if(!p.coverage||typeof p.coverage!=="object"||roles.some(r=>!Array.isArray(p.coverage[r])||!p.coverage[r].length||p.coverage[r].length>400||p.coverage[r].some(x=>!x||!( /^FMA\d+$/.test(x.fma) && !x.dataset || complete && r!=="bone" && ["lats","erectors","multifidus","rectus","internalOblique","transverse"].includes(r) && x.dataset==="Ecorche" && ["BodyParts3D","Z-Anatomy"].includes(x.upstream) && /^ecorche-node-\d+$/.test(x.element) && (x.fma===undefined||/^FMA\d+$/.test(x.fma)))||typeof x.element!=="string"||!/^[A-Za-z0-9_.-]{1,100}$/.test(x.element)||typeof x.name!=="string"||!x.name||x.name.length>200)))throw Error("Missing anatomical source provenance");
  const bones=new Set(p.coverage.bone.map(x=>x.fma));
  for(const id of [52734,52735,52748,52788,52789,16586,16587,24474,24475,24477,24478,24480,24481,23464,23465,23467,23468])if(!bones.has("FMA"+id))throw Error("Full-body skeleton is incomplete");
 }else if(p.schema!==1||p.region!=="chest-shoulders"||p.width!==640||p.height!==640)throw Error("Unsupported rendered anatomy package");
 if(!Array.isArray(p.views)||p.views.length!==viewList.length)throw Error("Invalid anatomy views");
 const seen=new Set();
 for(const view of p.views){
  if(!view||!viewList.some(([id])=>id===view.id)||seen.has(view.id)||!Array.isArray(view.layers)||view.layers.length!==roles.length||view.layers[0]?.role!=="bone")throw Error("Invalid anatomy view");
  seen.add(view.id);const found=new Set();
  for(const layer of view.layers){
   if(!layer||!roles.includes(layer.role)||found.has(layer.role)||![layer.x,layer.y,layer.w,layer.h].every(Number.isInteger)||layer.x<0||layer.y<0||layer.w<=0||layer.h<=0||layer.x+layer.w>p.width||layer.y+layer.h>p.height||!validPng(layer.image,layer.w,layer.h)||!validPng(layer.edge,layer.w,layer.h))throw Error("Invalid rendered muscle layer");
   found.add(layer.role);
  }
 }
 return p;
}
export function preferredRenderedView(headBand){
 const front=["pecClav","pecStern","deltFront","pecMinor","serratus","rectFem","vastLat","vastMed","vastInt","tibAnt","biLong","biShort","brachialis","rectus","oblique","addLong","addMagnus","addBrevis","iliopsoas","sartorius"].reduce((n,id)=>n+(headBand(id)||0),0),back=["deltRear","trapUpper","trapMiddle","trapLower","rhomboids","lats","erectors","gluteMax","gluteMed","gluteMin","bfLong","bfShort","semiT","semiM","gastMed","gastLat","soleus","triLong","triLateral","triMedial"].reduce((n,id)=>n+(headBand(id)||0),0);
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
export async function downloadRenderedPack(signal,progress=()=>{},{url=RENDERED_PACK_URL,native=Capacitor.isNativePlatform(),request=options=>CapacitorHttp.get(options),fetcher=globalThis.fetch}={}){
 if(![RENDERED_PACK_URL,FULL_BODY_PACK_URL,HIGH_RES_PACK_URL,COMPLETE_PACK_URL].includes(url))throw Error("Unknown anatomy download");
 if(signal?.aborted)throw new DOMException("Download cancelled","AbortError");
 if(native){
  // GitHub release redirects need not allow the Android WebView origin.
  // Call native HTTP only here: don't globally patch fetch or affect sync.
  progress(0,0);
  const response=await request({url,responseType:"arraybuffer",connectTimeout:15000,readTimeout:45000,headers:{Accept:"application/octet-stream","Accept-Encoding":"identity"}});
  if(signal?.aborted)throw new DOMException("Download cancelled","AbortError");
  const blob=nativeAnatomyBlob(response);progress(blob.size,blob.size);return blob;
 }
 const res=await fetcher(url,{signal,cache:"no-store"});if(!res.ok||!res.body)throw Error("Rendered anatomy pack unavailable ("+res.status+")");
 const total=Number(res.headers.get("content-length"))||0;if(total>MAX)throw Error("Anatomy download exceeds size limit");
 const reader=res.body.getReader();let size=0,parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX)throw Error("Anatomy download exceeds size limit");parts.push(value);progress(size,total)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return new Blob(parts,{type:"application/gzip"});
}

// Coverage of the installed render is independent of exercise involvement.
export function missingActiveRenderedRoles(pack,headBand,regionRoles=null){if(!pack)return [];const allowed=regionRoles?new Set(regionRoles):null,available=new Set(rolesForPack(pack));return FULL_BODY_ROLES.filter(id=>id!=="bone"&&!available.has(id)&&(!allowed||allowed.has(id))&&headBand(id)>0).sort((a,b)=>headBand(b)-headBand(a));}
// Legacy full-body packs contain one combined skeleton raster. Repaint its upper
// head region only in the anterior view, after muscle outlines. This is a
// bounded compositing approximation, not a separate segmented skull mesh.
export function frontSkullOverlay(view,bone,full){if(!full||view?.id!=="front"||bone?.role!=="bone"||![bone.x,bone.y,bone.w,bone.h].every(Number.isFinite)||bone.w<=0||bone.h<=0)return null;return {x:bone.x,y:bone.y,w:bone.w,h:Math.max(1,Math.round(bone.h*.14))};}
