import {readExtraState,planExtra,extraObject} from "./expandedImportModel.js";
import {saveFoodLibrary} from "./foodLibrary.js";
import {saveQuickLogs,validLog} from "./quickLog.js";
import {saveGymRoutines,validateGymRoutines} from "./gymRoutines.js";
// Writes through normal app persistence APIs. A failure leaves the server message
// pending; previously written exact records become duplicates on re-preview.
export async function applyExtraImports(rows,{storage=localStorage,onImportHabits,now=Date.now()}={}){
 const state=readExtraState(storage);
 for(const r of rows){
  if(planExtra(r,state).status!=="new")throw Error("Records changed. Preview again.");
  if(r.type==="nutrition"&&Date.parse(r.at)>now)throw Error("Only log food that has already been consumed.");
  if(r.type==="habit"&&!onImportHabits)throw Error("Habit import unavailable.");
 }
 const recipes=rows.filter(r=>r.type==="recipe").map(extraObject),logs=rows.filter(r=>r.type==="nutrition").map(extraObject),routines=rows.filter(r=>r.type==="workout").map(extraObject),habits=rows.filter(r=>r.type==="habit");
 if(logs.length&&![...state.logs,...logs].every(validLog))throw Error("Existing food logs require review.");
 if(routines.length)validateGymRoutines([...state.routines,...routines]);
 if(recipes.length)saveFoodLibrary({...state.library,presets:[...state.library.presets,...recipes]},storage);
 if(logs.length)saveQuickLogs([...logs,...state.logs].sort((a,b)=>b.timestamp-a.timestamp),storage);
 if(routines.length)saveGymRoutines([...state.routines,...routines],storage);
 if(habits.length)await onImportHabits(habits);
}
