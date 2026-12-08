// Random-access ZIP reader: only the directory and selected small entries are read.
const sig={end:0x06054b50,locator:0x07064b50,end64:0x06064b50,central:0x02014b50,local:0x04034b50};
const MAX_ENTRY=16*1024*1024,MAX_DIRECTORY=48*1024*1024,MAX_ENTRIES=100000;
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const u64=(d,p)=>{const n=d.getBigUint64(p,true);if(n>BigInt(Number.MAX_SAFE_INTEGER))throw Error("ZIP entry exceeds safe size");return Number(n)};
async function bytes(file,offset,length){if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<0||offset+length>file.size)throw Error("Invalid ZIP boundaries");const b=new Uint8Array(await file.slice(offset,offset+length).arrayBuffer());if(b.length!==length)throw Error("Incomplete ZIP read");return b}
function zip64Fields(extra,fields){const d=view(extra);for(let p=0;p+4<=extra.length;){const tag=d.getUint16(p,true),n=d.getUint16(p+2,true),end=p+4+n;if(end>extra.length)throw Error("Invalid ZIP extra field");if(tag===1){let q=p+4;return fields.map(x=>{if(x!==0xffffffff)return x;if(q+8>end)throw Error("Missing ZIP64 size");const y=u64(d,q);q+=8;return y})}p=end}if(fields.includes(0xffffffff))throw Error("Missing ZIP64 extra field");return fields}
export async function indexTakeoutZip(file,onProgress){
 if(file.size<22)throw Error("Choose a complete ZIP archive");
 const tailOffset=Math.max(0,file.size-65557),tail=await bytes(file,tailOffset,file.size-tailOffset),d=view(tail);let p=tail.length-22;
 for(;p>=0;p--)if(d.getUint32(p,true)===sig.end&&p+22+d.getUint16(p+20,true)===tail.length)break;
 if(p<0)throw Error("ZIP directory not found; download the complete archive.");
 if(d.getUint16(p+4,true)||d.getUint16(p+6,true))throw Error("Spanned ZIP archives are not supported; choose each complete Takeout ZIP separately.");
 let count=d.getUint16(p+10,true),size=d.getUint32(p+12,true),offset=d.getUint32(p+16,true);
 if(count===65535||size===0xffffffff||offset===0xffffffff){
  const loc=view(await bytes(file,tailOffset+p-20,20));if(loc.getUint32(0,true)!==sig.locator||loc.getUint32(4,true)!==0||loc.getUint32(16,true)!==1)throw Error("Unsupported ZIP64 archive");
  const z=view(await bytes(file,u64(loc,8),56));if(z.getUint32(0,true)!==sig.end64||z.getUint32(16,true)||z.getUint32(20,true))throw Error("Invalid ZIP64 directory");
  count=u64(z,32);size=u64(z,40);offset=u64(z,48);
 }
 if(count>MAX_ENTRIES||size>MAX_DIRECTORY||offset+size>tailOffset+p)throw Error("Archive directory exceeds the safe import limits.");
 const raw=await bytes(file,offset,size),v=view(raw),entries=[],decode=new TextDecoder("utf-8",{fatal:true});
 let at=0;
 for(let i=0;i<count;i++){
  if(at+46>raw.length||v.getUint32(at,true)!==sig.central)throw Error("Invalid ZIP directory record");
  const n=v.getUint16(at+28,true),extra=v.getUint16(at+30,true),comment=v.getUint16(at+32,true),next=at+46+n+extra+comment;
  if(next>raw.length)throw Error("Truncated ZIP directory");
  const name=decode.decode(raw.subarray(at+46,at+46+n)),[plain,compressed,local]=zip64Fields(raw.subarray(at+46+n,at+46+n+extra),[v.getUint32(at+24,true),v.getUint32(at+20,true),v.getUint32(at+42,true)]);
  if(!name.endsWith("/")&&!name.includes("\\")&&!name.split("/").some(x=>x===".."||x==="."||x==="")&&local<offset)entries.push({name,plain,compressed,local,flags:v.getUint16(at+8,true),method:v.getUint16(at+10,true),crc:v.getUint32(at+16,true)});
  at=next;
  if(onProgress&&((i+1)%250===0||i+1===count)){onProgress(i+1,count);await new Promise(resolve=>setTimeout(resolve,0));}
 }
 return entries;
}
const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
export function crc32(data){let c=0xffffffff;for(const b of data)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
export async function readTakeoutEntry(file,entry){
 if(entry.flags&1||![0,8].includes(entry.method))throw Error("Encrypted or unsupported compression");
 if(entry.plain>MAX_ENTRY||entry.compressed>MAX_ENTRY)throw Error("Entry exceeds 16 MB safe limit");
 const d=view(await bytes(file,entry.local,30));if(d.getUint32(0,true)!==sig.local||d.getUint16(8,true)!==entry.method||(d.getUint16(6,true)&1))throw Error("Invalid ZIP entry");
 const offset=entry.local+30+d.getUint16(26,true)+d.getUint16(28,true);
 if(offset+entry.compressed>file.size)throw Error("Truncated ZIP entry");
 let out;
 if(entry.method===0)out=await bytes(file,offset,entry.compressed);
 else{
  if(typeof DecompressionStream!=="function")throw Error("ZIP decompression unavailable in this WebView");
  const reader=file.slice(offset,offset+entry.compressed).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),chunks=[];let length=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>entry.plain||length>MAX_ENTRY){await reader.cancel();throw Error("ZIP expansion exceeds declared size")}chunks.push(value)}}finally{reader.releaseLock()}
  out=new Uint8Array(length);let cursor=0;for(const chunk of chunks){out.set(chunk,cursor);cursor+=chunk.length}
 }
 if(out.length!==entry.plain||crc32(out)!==entry.crc)throw Error("ZIP integrity check failed");
 return new TextDecoder("utf-8",{fatal:true}).decode(out);
}
export function takeoutCategory(name){const parts=name.split("/"),i=parts.findIndex(p=>p.toLowerCase()==="takeout"),folder=parts[i+1];return i>=0&&parts.length>i+2?folder:"Other files"}
export function isFitActivityFile(name){return /(?:^|\/)takeout\/fit\/.*\/(?:raw|derived)_com\.google\.activity\.segment(?:[_:.][^/]*)?\.json$/i.test(name)}
export function takeoutInventory(entries){const map=new Map();for(const e of entries){const name=takeoutCategory(e.name),row=map.get(name)||{name,files:0,bytes:0,supported:0};row.files++;row.bytes+=e.plain;if(isFitActivityFile(e.name))row.supported++;map.set(name,row)}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))}
