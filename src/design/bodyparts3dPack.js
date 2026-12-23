// Data is optional, immutable per version, and never included in app backups.
export const ANATOMY_PACK_URL="https://github.com/JosephD-93/FriendshipTree/releases/download/bodyparts3d-chest-v1/bodyparts3d-chest-v1.json.gz";
export const PACK_NAME="bodyparts3d-chest-v1.json.gz";
export const PACK_ATTRIBUTION="BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International";
const DB_NAME="ft_optional_anatomy_assets",STORE="packs",KEY="bodyparts3d-chest-v1";
export const MAX_PACK=40*1024*1024,MAX_EXPANDED=100*1024*1024;
const ROLES=new Set(["pecClav","pecStern","deltFront","deltSide","deltRear","pecMinor","serratus","trapLower","trapMiddle","trapUpper","rhomboids","bone"]);
export function validateAnatomyPack(p){
 if(!p||p.schema!==1||p.source!=="BodyParts3D 4.0"||p.region!=="chest-shoulders"||p.attribution!==PACK_ATTRIBUTION||!Array.isArray(p.meshes)||p.meshes.length<1||p.meshes.length>250)throw Error("Unsupported anatomy package");
 let vertices=0,triangles=0;const ids=new Set(),roles=new Set();
 for(const m of p.meshes){
  if(!m||typeof m.id!=="string"||!/^FJ\d+$/.test(m.id)||ids.has(m.id)||!/^FMA\d+$/.test(m.fma)||typeof m.name!=="string"||!m.name||m.name.length>150||!ROLES.has(m.role)||!Array.isArray(m.v)||!Array.isArray(m.i)||m.v.length<9||m.v.length%3||m.i.length<3||m.i.length%3)throw Error("Invalid anatomy mesh");
  ids.add(m.id);roles.add(m.role);vertices+=m.v.length/3;triangles+=m.i.length/3;
  if(vertices>1500000||triangles>2500000||m.v.some(v=>!Number.isFinite(v)||Math.abs(v)>=100000)||m.i.some(i=>!Number.isInteger(i)||i<0||i>=m.v.length/3))throw Error("Invalid or oversized anatomy geometry");
 }
 if([...ROLES].some(x=>!roles.has(x)))throw Error("Anatomy package is incomplete");
 return p;
}
export async function decodeAnatomyPack(blob){
 if(!(blob instanceof Blob)||!blob.size||blob.size>MAX_PACK)throw Error("Invalid or oversized anatomy download");
 if(typeof DecompressionStream==="undefined")throw Error("This device cannot unpack the anatomy module");
 const reader=blob.stream().pipeThrough(new DecompressionStream("gzip")).getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let size=0,parts=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_EXPANDED)throw Error("Anatomy package expands beyond its size limit");parts.push(decoder.decode(value,{stream:true}));}parts.push(decoder.decode());}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return validateAnatomyPack(JSON.parse(parts.join("")));
}
async function db(){
 return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);});
}
async function access(mode,fn){
 const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction(STORE,mode),req=fn(tx.objectStore(STORE));tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Anatomy storage cancelled"));});}finally{d.close();}
}
export const storedPack=()=>access("readonly",s=>s.get(KEY));
export const removePack=()=>access("readwrite",s=>s.delete(KEY));
export async function installPack(blob){const data=await decodeAnatomyPack(blob);await access("readwrite",s=>s.put(blob,KEY));return data;}
export async function downloadPack(signal,onProgress=()=>{}){
 const res=await fetch(ANATOMY_PACK_URL,{signal,cache:"no-store"});
 if(!res.ok||!res.body)throw Error("The optional anatomy pack is not available for direct download ("+res.status+").");
 const total=Number(res.headers.get("content-length"))||0;if(total>MAX_PACK)throw Error("Anatomy download is too large");
 const reader=res.body.getReader();let size=0,parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_PACK)throw Error("Anatomy download is too large");parts.push(value);onProgress(size,total);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return new Blob(parts,{type:"application/gzip"});
}
export function meshNormals(v,i){
 const n=new Float32Array(v.length);
 for(let j=0;j<i.length;j+=3){
  const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  for(const k of [a,b,c]){n[k]+=x;n[k+1]+=y;n[k+2]+=z;}
 }
 for(let k=0;k<n.length;k+=3){const len=Math.hypot(n[k],n[k+1],n[k+2]);if(len>1e-12){n[k]/=len;n[k+1]/=len;n[k+2]/=len;}else n[k+2]=1;}
 return n;
}
