import {RECIPE_NUTRIENTS,convertNutrient} from "./recipeNutrition.js";
import {archiveText,csvObjects} from "./nutritionPackArchive.js";
export async function parseSRArchive(entries){
 const foods=new Map(),units=new Map(),fields=new Map(RECIPE_NUTRIENTS.filter(x=>x[3]!=null).map(([key,,unit,id])=>[String(id),[key,unit]]));
 for(const f of csvObjects(await archiveText(entries,"food.csv"))){if(/^\d+$/.test(f.fdc_id)&&f.description)foods.set(f.fdc_id,{id:"usda:"+f.fdc_id,source:"USDA FoodData Central",sourceId:f.fdc_id,url:"https://fdc.nal.usda.gov/food-details/"+f.fdc_id+"/nutrients",name:f.description,detail:"SR Legacy · offline dataset",basis:"g",nutrients:{},offline:true});}
 for(const n of csvObjects(await archiveText(entries,"nutrient.csv")))units.set(n.id,n.unit_name);
 for(const n of csvObjects(await archiveText(entries,"food_nutrient.csv"))){
  const f=foods.get(n.fdc_id),field=fields.get(n.nutrient_id);if(!f||!field)continue;
  const value=convertNutrient(n.amount,units.get(n.nutrient_id),field[1]);if(value!==null)f.nutrients[field[0]]=value;
 }
 // Optional SR Legacy reference household portions are keyed by FDC ID.
 if([...entries.keys()].some(k=>k==="food_portion.csv"||k.endsWith("/food_portion.csv"))){
  const units=new Map();if([...entries.keys()].some(k=>k==="measure_unit.csv"||k.endsWith("/measure_unit.csv")))for(const row of csvObjects(await archiveText(entries,"measure_unit.csv")))units.set(row.id,row.name);
  for(const row of csvObjects(await archiveText(entries,"food_portion.csv"))){const f=foods.get(row.fdc_id),grams=Number(row.gram_weight);if(!f||!Number.isFinite(grams)||grams<=0)continue;const unit=units.get(row.measure_unit_id);const label=row.portion_description||[row.amount,unit==="undetermined"?"":unit,row.modifier].filter(Boolean).join(" ")||"Recorded portion";(f.portionChoices??=[]).push({grams,unit:"g",label});}
 }
 const result=Object.fromEntries([...foods.values()].filter(f=>Object.keys(f.nutrients).length).map(f=>[f.id,f]));
 if(Object.keys(result).length<100)throw Error("SR Legacy archive is incomplete or has unexpected columns");
 return result;
}
// CoFID 2021 user guide: acronym columns and units, per 100g except group Q
// (per 100ml). Do not equate UK retinol equivalents with US RAE, or trace with zero.
const cofidFields={KCALS:"kcal",PROT:"protein",CHO:"carbs",FAT:"fat",AOACFIB:"fiber",TOTSUG:"sugar",SATFOD:"saturated",MONOFOD:"monounsaturated",POLYFOD:"polyunsaturated",NA:"sodium",CA:"calcium",FE:"iron",MG:"magnesium",P:"phosphorus",K:"potassium",ZN:"zinc",CU:"copper",MN:"manganese",SE:"selenium",VITC:"vitaminC",VITD:"vitaminD",VITE:"vitaminE",VITK1:"vitaminK",THIA:"b1",RIBO:"b2",NIAC:"b3",PANTO:"b5",VITB6:"b6",FOLT:"folate",VITB12:"b12",CHOL:"cholesterol"};
const xml=text=>{const doc=new DOMParser().parseFromString(text,"application/xml");if(doc.querySelector("parsererror"))throw Error("Invalid workbook XML");return doc};
const tags=(doc,name)=>Array.from(doc.getElementsByTagNameNS("*",name));
const str=(node,name)=>tags(node,name).map(x=>x.textContent).join("");
const clean=s=>String(s??"").trim().replace(/\s+/g," ").toUpperCase();
// The published workbook prefixes worksheet titles with table numbers.
export function cofidSheetKind(name){const title=clean(name).replace(/^\d+(?:\.\d+)*\.?\s+/,"");return /^(PROXIMATES|INORGANICS|VITAMINS)$/.test(title)?title.toLowerCase():null;}
// Recognise the unit-bearing published workbook column names, not only
// abbreviations documented in the user guide. Do not infer unknown units.
const cofidDescriptions={
 "ENERGY (KCAL) (KCAL)":"KCALS","ENERGY (KCAL)":"KCALS","PROTEIN (G)":"PROT",
 "FAT (G)":"FAT","CARBOHYDRATE (G)":"CHO","TOTAL SUGARS (G)":"TOTSUG","AOAC FIBRE (G)":"AOACFIB","SATD FA /100G FD (G)":"SATFOD",
 "SODIUM (MG)":"NA","CALCIUM (MG)":"CA","IRON (MG)":"FE","ZINC (MG)":"ZN",
 "MAGNESIUM (MG)":"MG","PHOSPHORUS (MG)":"P","POTASSIUM (MG)":"K","COPPER (MG)":"CU","MANGANESE (MG)":"MN","SELENIUM (ΜG)":"SE",
 "VITAMIN C (MG)":"VITC","VITAMIN D (ΜG)":"VITD","VITAMIN B12 (ΜG)":"VITB12","FOLATE (ΜG)":"FOLT"
};
export function cofidColumns(rows){
 const columns=new Map(),explicit=new Set();
 for(const row of rows.filter(r=>r.number<=3))for(const [col,v] of Object.entries(row.cells)){
  const raw=clean(v).replace(/µ|μ/g,"Μ");
  const code=cofidDescriptions[raw]||raw;
  if(["NUMB","FOOD CODE","FOOD NUMBER"].includes(code))columns.set("NUMB",col);
  else if(["NAME","FOOD NAME"].includes(code))columns.set("NAME",col);
  else if(["GROUP","FOOD GROUP","FOOD SUB-GROUP CODE","FOOD SUBGROUP CODE"].includes(code))columns.set("GROUP",col);
  else if(Object.hasOwn(cofidFields,code)&&(!explicit.has(code)||cofidDescriptions[raw])){columns.set(code,col);if(cofidDescriptions[raw])explicit.add(code)}
 }
 return columns;
}
export function cofidProfilesFromSheets(sheets){
 const foods=new Map(),codeNames=new Map(),conflicts=new Set(),identities=new Map();
 // Process identified sheets first. A sheet with an unrecognised code header
 // can only contribute to a uniquely identified matching name AND group.
 const prepared=sheets.map(rows=>({rows,columns:cofidColumns(rows)})).sort((a,b)=>Number(b.columns.has("NUMB"))-Number(a.columns.has("NUMB")));
 const identityKey=(name,group)=>JSON.stringify([clean(name),group]);
 for(const {rows,columns} of prepared){
  if(!columns.has("NAME")||!columns.has("GROUP"))continue;
  for(const {number,cells} of rows){
   if(number<=3)continue;
   const name=String(cells[columns.get("NAME")]??"").trim(),group=clean(cells[columns.get("GROUP")]);
   if(!name||!/^[A-Z]{1,3}$/.test(group))continue;
   const basis=group.startsWith("Q")?"ml":"g",match=identityKey(name,group);
   let id=String(cells[columns.get("NUMB")]??"").trim(),key;
   if(columns.has("NUMB")){
    if(!/^[\d-]{3,10}$/.test(id))continue;
    key=id+"\u0000"+name;
    if(!codeNames.has(id))codeNames.set(id,new Set());codeNames.get(id).add(name);
    if(!identities.has(match))identities.set(match,new Set());identities.get(match).add(key);
   }else{
    const matches=identities.get(match);
    if(matches?.size!==1)continue;
    key=[...matches][0];id=foods.get(key)?.sourceId;if(!id)continue;
   }
   const f=foods.get(key)||{id:"cofid:"+id,source:"UK CoFID",sourceId:id,url:"https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid",name,detail:"CoFID 2021 · offline reference",basis,nutrients:{},offline:true};
   if(f.basis!==basis){conflicts.add(key);continue}
   for(const [code,col] of columns){if(!Object.hasOwn(cofidFields,code))continue;
    const raw=String(cells[col]??"").trim();
    if(!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))continue;
    const n=Number(raw);if(Number.isFinite(n)&&n>=0){const field=cofidFields[code];if(!columns.has("NUMB")&&Object.hasOwn(f.nutrients,field)&&f.nutrients[field]!==n){conflicts.add(key);continue}f.nutrients[field]=n;}
   }
   foods.set(key,f);
  }
 }
 // A duplicated source code must never cause unrelated foods to be merged.
 return Object.fromEntries([...foods.entries()].filter(([key,f])=>!conflicts.has(key)&&Object.keys(f.nutrients).length).map(([key,f])=>{const names=[...codeNames.get(f.sourceId)].sort();const id=names.length>1?f.id+"-"+(names.indexOf(f.name)+1):f.id;return [id,{...f,id}]}));
}
export async function parseCoFIDArchive(entries){
 const workbook=xml(await archiveText(entries,"xl/workbook.xml")),rels=xml(await archiveText(entries,"xl/_rels/workbook.xml.rels"));
 const shared=entries.has("xl/sharedStrings.xml")?tags(xml(await archiveText(entries,"xl/sharedStrings.xml")),"si").map(n=>str(n,"t")):[];
 const links=new Map(tags(rels,"Relationship").map(n=>[n.getAttribute("Id"),n.getAttribute("Target")]));
 const sheets=[],seen=new Set(),sheetNames=[];
 for(const sheet of tags(workbook,"sheet")){
  const name=sheet.getAttribute("name")||"",kind=cofidSheetKind(name);sheetNames.push(name);if(!kind)continue;seen.add(kind);
  const id=sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id"),target=links.get(id);
  if(!target)throw Error("Missing CoFID worksheet");
  const path=target.startsWith("/")?target.slice(1):"xl/"+target;
  const doc=xml(await archiveText(entries,path));
  sheets.push(tags(doc,"row").map(row=>({number:Number(row.getAttribute("r")),cells:Object.fromEntries(tags(row,"c").map(c=>{
   const col=(c.getAttribute("r")||"").replace(/\d+$/,""),type=c.getAttribute("t"),v=str(c,"v");return [col,type==="s"?shared[Number(v)]??"":type==="inlineStr"?str(c,"t"):v];
  }))})));
 }
 if(!["proximates","inorganics","vitamins"].every(kind=>seen.has(kind)))throw Error("CoFID expected nutrient tabs were not found. Tabs: "+sheetNames.join(", "));
 const profiles=cofidProfilesFromSheets(sheets);
 const all=Object.values(profiles),prox=all.filter(p=>p.nutrients.kcal!==undefined&&p.nutrients.protein!==undefined),joined=prox.filter(p=>p.nutrients.calcium!==undefined);
 if(all.length<100||joined.length<Math.max(100,Math.ceil(prox.length*.5)))throw Error("CoFID import incomplete: "+all.length+" foods recognised; "+joined.length+"/"+prox.length+" energy/protein records linked to calcium. No database was replaced. Columns: "+sheets.map(rows=>[...cofidColumns(rows).keys()].join(", ")).join(" | "));
 return profiles;
}
