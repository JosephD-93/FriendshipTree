import {logPortions,logNutrition,mealSnapshot} from "./foodLibrary.js";
import {RECIPE_FIELDS} from "./recipeNutrition.js";
import {makeFoodLog} from "./drinkPresets.js";
const valid=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const nameOf=r=>r.note||r.type||"Food";
const EPS=1e-8;
export const canCombineFood=r=>!!r&&["meal","snack"].includes(r.kind)&&!r.batchId&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&(!r.visibility||["public","normal","visible"].includes(r.visibility));
export function combinedRecipe(rows,{id,name}){
 if(!id||!name?.trim()||rows.length<2||rows.length>30||rows.some(r=>!canCombineFood(r)))throw Error("Select 2–30 food entries and name the recipe");
 const nutrition={},partial={},estimated={},direct={},coverage={},portions={};
 for(const r of rows)for(const [k,v] of Object.entries(logPortions(r)))portions[k]=(portions[k]||0)+v;
 for(const [key] of RECIPE_FIELDS){
  let sum=0,known=0,complete=0,approx=0,verified=0,hasVerified=false;
  for(const r of rows){
   const ref=r.recipeReference||{},full=logNutrition(r)[key],value=valid(full)?full:ref.partial?.[key];
   if(!valid(value))continue;
   known++;sum+=value;if(valid(full))complete++;
   if(ref.estimated?.[key]){approx++;if(valid(ref.direct?.[key])){verified+=ref.direct[key];hasVerified=true}}
   else{verified+=value;hasVerified=true}
  }
  if(known){(complete===rows.length?nutrition:partial)[key]=sum;coverage[key]=known;if(approx)estimated[key]=approx;if(hasVerified)direct[key]=verified}
 }
 const ingredients=rows.flatMap(r=>{
  const recipe=r.recipeSnapshot,scale=r.recipeReference?.servingsEaten;
  if(recipe?.rows?.length&&Number(recipe.servings)>0&&Number(scale)>0)return recipe.rows.map(x=>({...x,amount:Number(x.amount)*scale/recipe.servings}));
  return (r.ingredients||[]).filter(x=>Number(x.amount)>0&&["g","ml"].includes(x.unit)).map(x=>({name:x.name,amount:Number(x.amount),unit:x.unit,profile:null,original:nameOf(r),amountEstimated:false}));
 });
 const allQuantified=rows.every(r=>r.recipeSnapshot?.rows?.length&&Number(r.recipeSnapshot.servings)>0&&Number(r.recipeReference?.servingsEaten)>0||r.ingredients?.length&&r.ingredients.every(x=>Number(x.amount)>0&&["g","ml"].includes(x.unit)));
 const grams=allQuantified&&ingredients.every(x=>x.unit==="g"&&Number(x.amount)>0)?ingredients.reduce((s,x)=>s+x.amount,0):null;
 const provenance={partial,estimated,direct,coverage,ingredientCount:rows.length};
 return {id,name:name.trim().slice(0,200),icon:rows[0].iconId||"meal",kind:rows[0].kind,ingredients:[],portions,nutrition,favourite:false,components:[{name:name.trim().slice(0,200),iconId:rows[0].iconId||"meal",role:"main"}],combinedIngredients:rows.map(r=>({name:nameOf(r),sourceId:r.id})),inputWeight:grams,...(allQuantified&&ingredients.length?{recipe:{...provenance,servings:1,rows:ingredients,sourceUrl:"",groupPortionsMode:"manual"}}:{nutritionProvenance:provenance})};
}
export function makeCombinedBatch(rows,options){
 const {id,name,cookedWeight,day,totalServings=1}=options;
 const recipe=combinedRecipe(rows,{id:"recipe:"+id,name});
 if(rows.some(r=>r.day!==day)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Choose distinct foods from this day");
 const weight=cookedWeight===""||cookedWeight==null?null:Number(cookedWeight);
 if(weight!==null&&(!Number.isFinite(weight)||weight<=0||weight>100000))throw Error("Enter a valid cooked batch weight");
 const servings=Number(totalServings);if(!Number.isFinite(servings)||servings<=0||servings>1000)throw Error("Enter a positive number of batch servings");
 return {id,day,preparedAt:Date.now(),recipe,cookedWeight:weight,totalServings:servings,originalIds:rows.map(r=>r.id),discardedFraction:0};
}
export function batchRemaining(batch,logs){
 const consumed=logs.filter(r=>r.batchId===batch.id).reduce((s,r)=>s+(valid(r.batchFraction)?r.batchFraction:0),0);
 const discarded=valid(batch.discardedFraction)?batch.discardedFraction:0;
 const raw=1-consumed-discarded;
 return {consumed,remaining:Math.max(0,raw),overdrawn:raw < -EPS};
}
export function availableBatches(batches,logs){
 const ids=new Set(logs.map(r=>r.id));
 return (batches||[]).filter(b=>b?.recipe&&b.trackLeftovers!==false&&b.originalIds?.every(id=>!ids.has(id))&&batchRemaining(b,logs).remaining>EPS).sort((a,b)=>b.preparedAt-a.preparedAt);
}
export function fractionOfBatch(value,unit,batch){
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0)throw Error("Enter how much you ate");
 const fraction=unit==="percent"?n/100:unit==="grams"?n/(batch.cookedWeight||NaN):unit==="servings"?n/(batch.totalServings||1):unit==="fraction"?n:NaN;
 if(!Number.isFinite(fraction)||fraction<=0||fraction>1+EPS)throw Error("Choose a portion up to the whole batch");
 return Math.min(1,fraction);
}
export function batchFoodLog(batch,{id,day,time,fraction,mealCategory,now=new Date()}){
 if(!Number.isFinite(fraction)||fraction<=0||fraction>1+EPS)throw Error("Choose a valid portion");
 const preset=batch.recipe;
 const row=makeFoodLog({id,day,time,description:preset.name,kind:mealCategory==="snack"?"snack":mealCategory?"meal":preset.kind,now});
 const snap=mealSnapshot(preset,[],fraction);
 // Batch identities are independent from reusable recipe identities.
 delete snap.presetId;
 return {...row,...snap,...(mealCategory?{mealCategory}:{}),batchId:batch.id,batchFraction:fraction,batchCookedWeight:batch.cookedWeight};
}
export function combineFoodLogs(logs,selected,batch,options){
 const current=selected.map(r=>logs.find(x=>x.id===r.id));
 if(current.some((r,i)=>!r||JSON.stringify(r)!==JSON.stringify(selected[i])))throw Error("Food entries changed; select them again");
 if(batch.originalIds.length!==selected.length||selected.some(r=>!batch.originalIds.includes(r.id)))throw Error("Batch selection changed");
 const row=batchFoodLog(batch,options),ids=new Set(batch.originalIds);
 if(logs.some(r=>r.id===row.id))throw Error("Meal already logged");
 return [...logs.filter(r=>!ids.has(r.id)),row].sort((a,b)=>b.timestamp-a.timestamp);
}
export function consumeBatch(logs,batch,options){
 const state=batchRemaining(batch,logs);
 if(state.overdrawn||options.fraction>state.remaining+EPS||!availableBatches([batch],logs).length)throw Error("Not enough remaining; refresh the batch");
 const row=batchFoodLog(batch,options);
 if(logs.some(r=>r.id===row.id))throw Error("Meal already logged");
 return [...logs,row].sort((a,b)=>b.timestamp-a.timestamp);
}

export function reviseBatchConsumption(logs,batch,id,fraction){
 const old=logs.find(r=>r.id===id&&r.batchId===batch.id);
 if(!old)throw Error("Meal no longer exists");
 const max=batchRemaining(batch,logs.filter(r=>r.id!==id));
 if(max.overdrawn||fraction>max.remaining+EPS)throw Error("Not enough remaining to increase this portion");
 const scaled=batchFoodLog(batch,{id,day:old.day,time:old.time,fraction,mealCategory:old.mealCategory});
 return logs.map(r=>r===old?{...old,...scaled,timestamp:old.timestamp}:r);
}
export function discardRemainingBatch(batch,logs){
 const state=batchRemaining(batch,logs);
 if(state.overdrawn)throw Error("Batch has conflicting consumption records");
 return {...batch,discardedFraction:(batch.discardedFraction||0)+state.remaining};
}
