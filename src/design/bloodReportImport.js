import {BLOOD_FIELDS,EXTRA_FIELDS} from "./healthAgeModel.js";
const fields=[...BLOOD_FIELDS,...EXTRA_FIELDS];
const norm=s=>String(s??"").trim().toLowerCase().replace(/[µμ]/g,"u").replace(/[–−]/g,"-").replace(/[^a-z0-9]/g,"");
const units=s=>String(s??"").toLowerCase().trim().replace(/[µμ]/g,"u").replace(/×/g,"x").replace(/⁹/g,"9").replace(/³/g,"3").replace(/\s|\^/g,"");
const aliases={
 albumin:["albumin","serum albumin"],creatinine:["creatinine","serum creatinine"],glucose:["fasting glucose","fasting plasma glucose","fasting blood glucose"],crp:["crp","c reactive protein","hs crp","high sensitivity crp"],lymph:["lymphocytes","lymphocyte percentage","lymphocytes %","lymphocyte %"],mcv:["mcv","mean cell volume","mean corpuscular volume"],rdw:["rdw-cv","rdw cv","red cell distribution width cv","rdw"],alp:["alp","alkaline phosphatase"],wbc:["wbc","white blood cells","white blood cell count","white cell count","total white cell count"],b12:["vitamin b12","b12","serum b12"],vitd:["25-oh vitamin d","25 hydroxy vitamin d","25oh vitamin d"],ferritin:["ferritin","serum ferritin"],hba1c:["hba1c","haemoglobin a1c"],totalChol:["total cholesterol","cholesterol total"],hdl:["hdl","hdl cholesterol"],ldl:["ldl","ldl cholesterol"],triglycerides:["triglycerides"],tsh:["tsh","thyroid stimulating hormone"]
};
const labels=new Map(Object.entries(aliases).flatMap(([k,xs])=>xs.map(x=>[norm(x),k])));
const convert=(key,unit)=>{
 const u=units(unit),base=units(fields.find(x=>x[0]===key)?.[2]);
 if(u===base)return 1;
 if(key==="albumin"&&u==="g/dl")return 10;
 if(key==="creatinine"&&u==="mg/dl")return 88.4;
 if(key==="glucose"&&u==="mg/dl")return 1/18.0182;
 if(key==="crp"&&u==="mg/dl")return 10;
 if(key==="wbc"&&["10^9/l","10x9/l","109/l","x109/l","10^3/ul","103/ul","x103/ul","k/ul"].map(units).includes(u))return 1;
 if(["totalChol","hdl","ldl"].includes(key)&&u==="mg/dl")return 1/38.67;
 if(key==="triglycerides"&&u==="mg/dl")return 1/88.57;
 if(key==="vitd"&&u==="ng/ml")return 2.496;
 if(key==="b12"&&u==="pg/ml")return 1;
 if(key==="ferritin"&&u==="ng/ml")return 1;
 return null;
};
const numeric=s=>/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(String(s??"").trim())?Number(s):null;
const round=x=>Number(x.toPrecision(12));
// One line per marker. Delimited rows support quotes; multiline cells deliberately rejected.
function split(line,delimiter){const cells=[];let buf="",quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){buf+='"';i++}else quoted=!quoted;}else if(c===delimiter&&!quoted){cells.push(buf.trim());buf=""}else buf+=c;}if(quoted)return null;cells.push(buf.trim());return cells;}
const dateOK=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
export function parseBloodReport(text){
 if(typeof text!=="string"||text.length>200000)throw Error("Use a text or CSV report under 200,000 characters");
 const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const result={candidates:[],additional:[],issues:[],date:"",blocked:false};
 if(!lines.length)return result;
 const first=lines[0],delimiter=first.includes("\t")?"\t":first.includes(",")?",":first.includes(";")?";":null;
 const head=delimiter?split(first,delimiter):null;
 const header=head?.map(norm),hasHeader=header?.some(x=>["marker","test","analyte","name"].includes(x));
 const idx=hasHeader?{
 marker:header.findIndex(x=>["marker","test","analyte","name"].includes(x)),
 value:header.findIndex(x=>["value","result"].includes(x)),unit:header.findIndex(x=>["unit","units"].includes(x)),
 low:header.findIndex(x=>["lower","referencelow","low","min"].includes(x)),high:header.findIndex(x=>["upper","referencehigh","high","max"].includes(x)),date:header.findIndex(x=>["date","drawdate","sampledate","collectiondate"].includes(x))
 }:null;
 if(hasHeader&&(idx.value<0||idx.unit<0))return {...result,blocked:true,issues:[{line:1,reason:"CSV header must contain marker, value and unit"}]};
 const dates=new Set(),byKey=new Map(),duplicates=new Set();
 for(let i=hasHeader?1:0;i<lines.length;i++){
  const line=lines[i],lineNo=i+1;let marker,value,unit,low,high,date;
  const dateLine=line.match(/^(?:blood draw date|sample date|collection date|date)\s*[:=]\s*(.+)$/i);
  if(dateLine){if(dateOK(dateLine[1]))dates.add(dateLine[1]);else{result.issues.push({line:lineNo,reason:"Date must use YYYY-MM-DD"});result.blocked=true;}continue;}
  if(delimiter&&line.includes(delimiter)){
   const p=split(line,delimiter);
   if(!p){result.issues.push({line:lineNo,reason:"Malformed delimited row"});continue;}
   if(idx){[marker,value,unit,low,high,date]=["marker","value","unit","low","high","date"].map(k=>p[idx[k]]);}
   else [marker,value,unit,low,high,date]=p;
  }else{
   const m=line.match(/^(.+?)\s*[:=]?\s+([<>≤≥]?\s*(?:\d+(?:\.\d+)?|\.\d+))\s+(\S+)(?:\s+([0-9.]+)\s*[-–]\s*([0-9.]+))?\s*$/);
   if(m)[,marker,value,unit,low,high]=m;
   else {const q=line.match(/^(.+?)\s*[:=]\s*(negative|positive|reactive|non[- ]reactive|detected|not detected|equivocal|indeterminate)$/i);if(q)[,marker,value]=q;}
  }
  if(date){if(dateOK(date))dates.add(date);else{result.issues.push({line:lineNo,reason:"Invalid sample date; use YYYY-MM-DD"});result.blocked=true;}}
  // Preserve unfamiliar, censored or unsupported observations separately from model inputs.
  // A reviewer must confirm that this is an actual test, not a header or OCR artefact.
  const preserve=()=>{if(!marker?.trim()||!String(value??"").trim())return;result.additional.push({key:"extra:"+lineNo,name:marker.trim(),reportedName:marker.trim(),result:String(value).trim(),unit:String(unit??"").trim(),reference:[low,high].filter(Boolean).join(" – "),category:"Unclassified",line:lineNo});};
  const key=labels.get(norm(marker));
  if(!key){preserve();result.issues.push({line:lineNo,reason:"Unrecognised marker or row format"});continue;}
  const n=numeric(value),factor=convert(key,unit);
  if(n===null||factor===null){preserve();result.issues.push({line:lineNo,reason:"Unquantified result or unsupported unit for "+marker});continue;}
  if(key==="lymph"&&n>100){preserve();result.issues.push({line:lineNo,reason:"Lymphocytes must be a percentage"});continue;}
  const [id,label,targetUnit]=fields.find(x=>x[0]===key);
  const r={key:id,label,value:round(n*factor),unit:targetUnit,originalValue:n,originalUnit:unit,originalName:marker,line:lineNo};
  if(low||high){
   const l=numeric(low),h=numeric(high);
   if(l!==null&&h!==null&&h>l)r.range={lo:round(l*factor),hi:round(h*factor)};
   else result.issues.push({line:lineNo,reason:"Reference interval omitted: invalid bounds"});
  }
  if(byKey.has(key)){duplicates.add(key);result.issues.push({line:lineNo,reason:"Repeated "+label+"; enter the correct reading manually"});}
  else byKey.set(key,r);
 }
 if(dates.size>1){result.blocked=true;result.issues.push({line:0,reason:"Multiple blood draw dates detected; import one blood draw at a time"});}
 result.date=dates.size===1?[...dates][0]:"";
 result.candidates=[...byKey.values()].filter(x=>!duplicates.has(x.key));
 return result;
}
export function bloodDraftFromReview(review,keys,date,source=""){
 if(review?.blocked||!dateOK(date)||(review.date&&review.date!==date))throw Error("Confirm the single blood draw date");
 const chosen=review.candidates.filter(r=>keys.includes(r.key));
 const additional=(review.additional||[]).filter(r=>keys.includes(r.key));
 if(!chosen.length&&!additional.length)throw Error("Select at least one result");
 return {date,source,additional,values:Object.fromEntries(chosen.map(r=>[r.key,String(r.value)])),ranges:Object.fromEntries(chosen.filter(r=>r.range).map(r=>[r.key,{lo:String(r.range.lo),hi:String(r.range.hi)}])),imported:Object.fromEntries(chosen.map(r=>[r.key,{originalValue:r.originalValue,originalUnit:r.originalUnit,originalName:r.originalName,line:r.line}]))};
}
