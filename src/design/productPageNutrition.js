import {RECIPE_FIELDS,convertNutrient} from "./recipeNutrition.js";
const labels=[["energy","kcal","kcal"],["fat","fat","g"],["(?:of which )?(?:saturates|saturated fat)","saturated","g"],["carbohydrates?","carbs","g"],["(?:of which )?sugars?","sugar","g"],["fib(?:re|er)","fiber","g"],["protein","protein","g"],["salt","sodium","mg"],["sodium","sodium","mg"],...RECIPE_FIELDS.filter(([id])=>["calcium","iron","magnesium","phosphorus","potassium","zinc","copper","manganese","selenium","vitaminC","vitaminD","vitaminE","vitaminK"].includes(id)).map(([id,label,unit])=>[label,id,unit])];
export function parseProductNutrition(text){
 const lines=String(text||"").replace(/\u00a0/g," ").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const basisLine=lines.findIndex(s=>/\bper\s*100\s*(g|ml)\b/i.test(s));
 if(basisLine<0)throw Error("No explicit per 100 g or per 100 ml nutrition table found");
 const basis=lines[basisLine].match(/\bper\s*100\s*(g|ml)\b/i)[1].toLowerCase();
 const nutrients={};
 for(const line of lines.slice(basisLine+1,basisLine+45)){
  if(/^(ingredients|allergens|storage|where to buy|these values|%|reference intake)/i.test(line))break;
  for(const [pattern,id,unit] of labels){
   const m=line.match(new RegExp("^"+pattern+"\\s*[:–-]?\\s*(.+)$","i"));if(!m)continue;
   if(id==="kcal"){const kcal=m[1].match(/(\d+(?:[.,]\d+)?)\s*kcal/i),kj=m[1].match(/(\d+(?:[.,]\d+)?)\s*kj/i);const val=kcal?Number(kcal[1].replace(",",".")):kj?convertNutrient(kj[1].replace(",","."),"kj","kcal"):null;if(val!==null&&Number.isFinite(val))nutrients.kcal=val;continue}
   const v=m[1].match(/^(\d+(?:[.,]\d+)?)\s*(mg|[µμu]g|g)\b/i);if(!v)continue;
   let n=convertNutrient(v[1].replace(",","."),v[2],unit);
   if(n!==null&&pattern==="salt")n/=2.5;
   if(n!==null&&!(id==="sodium"&&pattern==="salt"&&Object.hasOwn(nutrients,id)))nutrients[id]=n;
  }
 }
 if(Object.keys(nutrients).length<3)throw Error("Nutrition table could not be read reliably; paste the per-100 values instead");
 return {basis,nutrients};
}
export function productProfileFromText({name,url,text,id}){
 if(!name?.trim()||!id)throw Error("Enter the exact product name");
 const data=parseProductNutrition(text);
 return {id:"web:"+id,name:name.trim().slice(0,200),source:"Manufacturer / retailer page",url:url||"",...data,updatedAt:new Date().toISOString(),detail:"Imported label · review against packaging"};
}

// OCR may break a row between its label and value. Only join an adjacent
// numeric line to a recognised label, never guess a whole column's order.
export function normalizeLabelPhotoText(text){
 const lines=String(text||"").replace(/\u00a0/g," ").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const out=[];
 const labelOnly=new RegExp("^(?:"+labels.map(([pattern])=>pattern).join("|")+")\\s*[:–-]?$","i");
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(labelOnly.test(line)&&/^\d+(?:[.,]\d+)?\s*(?:kcal|kj|mg|[µμu]g|g)\b/i.test(lines[i+1]||"")){
   out.push(line+" "+lines[++i]);continue;
  }
  out.push(line);
 }
 return out.join("\n");
}
export function photoLabelProfile({name,text,id}){
 const normalized=normalizeLabelPhotoText(text);
 // Reject layouts where a serving column may precede the per-100 column.
 // Users can edit the recognised text to retain only the per-100 values.
 const lines=normalized.split("\n"),header=lines.findIndex(s=>/\bper\s*100\s*(g|ml)\b/i.test(s));
 if(header<0)throw Error("Confirm the label says per 100 g or per 100 ml in the recognised text");
 if(lines.slice(Math.max(0,header-2),header).some(s=>/\bper\s+(?:serving|portion|pack|slice)\b/i.test(s))||/\bper\s+(?:serving|portion|pack|slice)\b.*\bper\s*100\s*(g|ml)\b/i.test(lines[header]))
  throw Error("Serving column may come first. Edit the text to keep only the per-100 values");
 const p=productProfileFromText({name,text:normalized,id});
 return {...p,id:"photo:"+id,source:"Package label (photo)",detail:"On-device text recognition · verify against original label"};
}
