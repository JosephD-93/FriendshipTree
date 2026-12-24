// Fixed official sources. Update release metadata here, never redownload on startup.
export const NUTRITION_PACKS=[
 {id:"off-uk",name:"UK packaged foods · Open Food Facts",version:"1",size:"Up to 20 MB",url:"https://github.com/JosephD-93/FriendshipTree/releases/download/uk-product-pack-v1/uk-product-pack.zip",format:"off-uk",description:"UK branded products · separate ODbL database; check package basis"},
 {id:"cofid",name:"UK CoFID",version:"2021-03",size:"4.42 MB",url:"https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx",format:"xlsx",description:"UK foods · official workbook"},
 {id:"foundation",name:"USDA Foundation Foods",version:"2026-10",size:"681 KB",url:"https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2026-10-29.zip",format:"json",description:"Detailed analytical nutrient profiles"},
 {id:"sr",name:"USDA SR Legacy",version:"2018-04",size:"6.7 MB",url:"https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip",format:"csv",description:"Extensive generic food catalogue"}
];
const MAX_ENTRY=80*1024*1024;
// Read ZIP central directory (including archives with data descriptors).
export function zipEntries(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true);
 let e=bytes.length-22;while(e>=Math.max(0,bytes.length-65557)&&u32(e)!==0x06054b50)e--;
 if(e<0||e<bytes.length-65557)throw Error("Invalid ZIP archive");
 const n=u16(e+10);if(n>3000)throw Error("Too many archive entries");
 let p=u32(e+16);const entries=new Map(),decode=new TextDecoder();
 for(let i=0;i<n;i++){
  if(p+46>bytes.length||u32(p)!==0x02014b50)throw Error("Invalid ZIP directory");
  const method=u16(p+10),compressed=u32(p+20),size=u32(p+24),nl=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42);
  const name=decode.decode(bytes.subarray(p+46,p+46+nl));p+=46+nl+extra+comment;
  entries.set(name,async()=>{
   if(size>MAX_ENTRY||offset+30>bytes.length||u32(offset)!==0x04034b50)throw Error("Archive entry too large or invalid");
   const start=offset+30+u16(offset+26)+u16(offset+28);if(start+compressed>bytes.length)throw Error("Truncated archive");
   const payload=bytes.subarray(start,start+compressed);
   if(method===0){if(payload.length!==size)throw Error("Invalid archive size");return payload;}
   if(method!==8)throw Error("Unsupported ZIP compression");
   const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),chunks=[];let total=0;
   try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>size||total>MAX_ENTRY)throw Error("Invalid expanded size");chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
   if(total!==size)throw Error("Incomplete archive entry");
   const out=new Uint8Array(total);let at=0;for(const c of chunks){out.set(c,at);at+=c.length}return out;
  });
 }
 return entries;
}
export function* csvRows(text){
 let row=[],field="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else quoted=false}else field+=c}
 else if(c==='"'&&!field)quoted=true;else if(c===','){row.push(field);field=""}else if(c==='\n'){row.push(field.replace(/\r$/,""));yield row;row=[];field=""}else field+=c}
 if(quoted)throw Error("Malformed CSV");if(row.length||field){row.push(field.replace(/\r$/,""));yield row}
}
export function csvObjects(text){
 const rows=csvRows(text),head=rows.next().value?.map(x=>x.replace(/^\uFEFF/,"").trim());
 if(!head)throw Error("Empty CSV");
 return (function*(){for(const r of rows)if(r.length===head.length)yield Object.fromEntries(head.map((k,i)=>[k,r[i]]))})();
}
export async function archiveText(entries,suffix){
 const match=[...entries.keys()].find(k=>k===suffix||k.endsWith("/"+suffix));
 if(!match)throw Error("Missing "+suffix+" in archive");
 return new TextDecoder().decode(await entries.get(match)());
}
