import {RECIPE_FIELDS} from "./recipeNutrition.js";
export const DEFAULT_ROUNDING={kcal:10,protein:2,carbs:5,fat:2,fiber:2,percent:2};
export const ROUNDING_OPTIONS={kcal:[1,5,10,25,50],protein:[1,2,5,10],carbs:[1,2,5,10],fat:[1,2,5,10],fiber:[.1,1,2,5,10],percent:[1,2,5,10]};
export const DEFAULT_PINS=["kcal","macro","fiber"];
export function nutritionPreferences(raw={}){
 const rounding={...DEFAULT_ROUNDING};
 for(const [id,options] of Object.entries(ROUNDING_OPTIONS))if(options.includes(raw?.rounding?.[id]))rounding[id]=raw.rounding[id];
 const allowed=new Set(["macro",...RECIPE_FIELDS.map(([id])=>id)]);
 const pins=Array.isArray(raw?.pins)?[...new Set(raw.pins.filter(id=>allowed.has(id)))]:[...DEFAULT_PINS];
 const targets=Object.fromEntries(RECIPE_FIELDS.flatMap(([id])=>{const value=raw?.targets?.[id];return typeof value==="number"&&Number.isFinite(value)&&value>0?[[id,value]]:[]}));
 return {rounding,pins,targets,estimates:raw?.estimates!==false};
}
export function roundNutrient(value,id,rounding=DEFAULT_ROUNDING){
 if(!Number.isFinite(value)||value<0)return null;
 const step=rounding[id];return step?Number((Math.round(value/step)*step).toFixed(8)):Number(value.toPrecision(4));
}
export function nutritionText(value,id,unit,rounding=DEFAULT_ROUNDING){
 const n=roundNutrient(value,id,rounding);return n===null?"—":n.toLocaleString("en-GB",{maximumFractionDigits:6})+(unit?" "+unit:"");
}
const valid=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
// Preserve partial subtotals and confirmed equivalent-food estimates separately.
// Historic manual entries without recipe metadata retain their recorded values.
export function dashboardNutrition(logs,day,includeEstimates=true){
 const rows=logs.filter(r=>r.day===day),out={};
 for(const [id,label,unit] of RECIPE_FIELDS){
  let value=0,complete=0,known=0,estimated=0;
  for(const row of rows){
   const ref=row.recipeReference;
   const base=row.nutrition?.[id]??(id==="kcal"?row.kcal:undefined);
   const isEstimate=!!ref?.estimated?.[id]&&valid(base);
   let amount=base,full=valid(base),approx=isEstimate;
   if(!full&&valid(ref?.partial?.[id])){amount=ref.partial[id];approx=!!ref.estimated?.[id]}
   if(!includeEstimates&&approx){amount=ref?.direct?.[id];full=false;approx=false}
   if(!valid(amount))continue;
   value+=amount;known++;if(full)complete++;if(approx)estimated++;
  }
  out[id]={id,label,unit,value:known?value:null,complete,known,estimated,entries:rows.length,partial:complete<rows.length};
 }
 return out;
}
export function macroProportions(nutrients){
 const ids=["protein","carbs","fat"],factors=[4,4,9],vals=ids.map((id,i)=>valid(nutrients[id]?.value)?nutrients[id].value*factors[i]:null);
 if(vals.some(v=>v===null))return null;const total=vals.reduce((a,b)=>a+b,0);if(!total)return null;
 return ids.map((id,i)=>({id,value:nutrients[id].value,percent:100*vals[i]/total,partial:nutrients[id].partial,estimated:nutrients[id].estimated}));
}
