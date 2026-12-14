// Catalogue exchange deliberately excludes results, dates, sources, counts and reference intervals.
export const LAB_CATEGORIES=["Unclassified","Haematology","Liver function","Kidney function & electrolytes","Nutrition","Metabolic health","Hormones","Inflammation & immunity","Specialist tests","Other"];
const clean=(v,max)=>typeof v==="string"&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v)&&v===v.trim();
const identity=r=>({name:String(r.reportedName||r.name||"").trim(),unit:String(r.unit||"").trim()});
const id=r=>JSON.stringify([r.name,r.unit]);
export function catalogueTests(draws){
 const map=new Map();
 for(const d of draws||[])for(const r of d.additional||[]){
  const t=identity(r);if(!t.name||!clean(t.name,200)||!clean(t.unit,100))continue;
  map.set(id(t),t);
 }
 return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.unit.localeCompare(b.unit));
}
export const catalogueKey=id;
export function exportCatalogue(draws,keys){
 const allowed=new Set(keys);
 return JSON.stringify({version:1,kind:"friendshiptree-test-catalogue",tests:catalogueTests(draws).filter(t=>allowed.has(id(t)))},null,2);
}
export function reviewCatalogueCorrections(text,draws){
 if(typeof text!=="string"||text.length>100000)throw Error("Use a correction file under 100,000 characters");
 let data;try{data=JSON.parse(text)}catch{throw Error("Invalid JSON correction text")}
 if(!data||data.version!==1||data.kind!=="friendshiptree-test-corrections"||!Array.isArray(data.tests)||!data.tests.length||data.tests.length>500||Object.keys(data).sort().join(",")!=="kind,tests,version")throw Error("Invalid correction format");
 const known=new Set(catalogueTests(draws).map(id)),seen=new Set();
 return data.tests.map(t=>{
  if(!t||Object.keys(t).sort().join(",")!=="category,displayName,name,unit"||!clean(t.name,200)||!t.name||!clean(t.unit,100)||!clean(t.displayName,200)||!t.displayName||!LAB_CATEGORIES.includes(t.category))throw Error("Every correction needs the exact original name and unit, a display name and a supported category");
  const key=id(t);
  if(!known.has(key)||seen.has(key))throw Error("Unknown or repeated test identity: "+t.name);
  seen.add(key);
  return {name:t.name,unit:t.unit,displayName:t.displayName,category:t.category,key};
 });
}
export function applyCatalogueCorrections(draws,text,selected){
 const rows=reviewCatalogueCorrections(text,draws),keys=new Set(selected);
 if(!keys.size||[...keys].some(k=>!rows.some(r=>r.key===k)))throw Error("Select valid corrections to apply");
 const map=new Map(rows.filter(r=>keys.has(r.key)).map(r=>[r.key,r]));
 return draws.map(d=>{
  if(!Array.isArray(d.additional))return d;
  return {...d,additional:d.additional.map(r=>{
   const original=identity(r),change=map.get(id(original));
   return change?{...r,reportedName:r.reportedName||r.name,name:change.displayName,category:change.category}:r;
  })};
 });
}
