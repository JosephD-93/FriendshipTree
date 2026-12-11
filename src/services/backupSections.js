// Versioned, content-addressed app data for local recovery only. Portable
// exports keep their independent v5 package. Never trust a filename as data.
export const SECTION_FORMAT="FriendshipTreeSectionedRecovery";
export const sectionFolder=folder=>folder+"/incremental-assets/records";
const graphKeys=["nodes","links","dimensions"];
const validName=name=>typeof name==="string"&&/^app-[a-f0-9]{64}\.json$/.test(name);
const validKey=(kind,key)=>kind==="graph"?graphKeys.includes(key):kind==="storage"&&typeof key==="string"&&key.startsWith("ft_")&&key.length<=256;
function validateRefs(refs){
 if(!Array.isArray(refs)||refs.length>10000)throw Error("Invalid app-data section index");
 const keys=new Set();
 for(const r of refs){
   if(!r||!validKey(r.kind,r.key)||!validName(r.name)||!Number.isSafeInteger(r.size)||r.size<=0)throw Error("Invalid recovery data section");
   const k=r.kind+":"+r.key;if(keys.has(k))throw Error("Duplicate recovery data section");keys.add(k);
 }
 for(const key of graphKeys)if(!keys.has("graph:"+key))throw Error("Missing graph recovery section: "+key);
 return refs;
}
export async function planBackupSections(manifest,identify){
 const {localStorageData,nodes,links,dimensions,...header}=manifest;
 if(!Array.isArray(nodes)||!Array.isArray(links)||!dimensions||typeof dimensions!=="object")throw Error("Incomplete graph for sectioned backup");
 const records=[];
 const add=async(kind,key,value)=>{
  if(!validKey(kind,key)||kind==="storage"&&typeof value!=="string")throw Error("Invalid backup section: "+key);
  const record={kind,key,value}, {hash,size}=await identify(record);
  records.push({ref:{kind,key,name:"app-"+hash+".json",size},record});
 };
 for(const key of Object.keys(localStorageData||{}).sort())await add("storage",key,localStorageData[key]);
 for(const key of graphKeys)await add("graph",key,manifest[key]);
 const refs=validateRefs(records.map(r=>r.ref));
 return {records,manifest:{...header,format:SECTION_FORMAT,version:1,appDataSections:refs,incrementalRecovery:{...header.incrementalRecovery,version:2}}};
}
export function appSectionRefs(manifest){
 if(manifest?.format!==SECTION_FORMAT||manifest.version!==1||manifest.incrementalRecovery?.version!==2||manifest.incrementalRecovery.assetFolder!=="incremental-assets/photos")throw Error("Unsupported sectioned recovery manifest");
 return validateRefs(manifest.appDataSections);
}
export async function hydrateBackupSections(manifest,read,identify){
 const refs=appSectionRefs(manifest),storage={},graph={};
 for(const ref of refs){
  const record=await read(ref.name);
  if(!record||record.kind!==ref.kind||record.key!==ref.key)throw Error("Recovery data section identity mismatch");
  const {hash,size}=await identify(record);
  if(ref.name!=="app-"+hash+".json"||size!==ref.size)throw Error("Recovery data section content verification failed: "+ref.key);
  if(ref.kind==="storage"){if(typeof record.value!=="string")throw Error("Invalid saved section value");storage[ref.key]=record.value;}
  else graph[ref.key]=record.value;
 }
 if(!Array.isArray(graph.nodes)||!Array.isArray(graph.links)||!graph.dimensions||typeof graph.dimensions!=="object"||Array.isArray(graph.dimensions))throw Error("Invalid graph recovery data");
 const {appDataSections,...header}=manifest;
 return {...header,format:"FriendshipTreeBackupPackage",version:5,localStorageData:storage,...graph};
}
