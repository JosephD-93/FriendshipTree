// Optional observations, never inferred from weight/reps or copied from prior sets.
export const SET_TYPES=[["working","Working"],["warmup","Warm-up"],["technique","Technique / light practice"],["test","Performance test"]];
export const EFFORT_FIELDS=["setType","rir","rpe"];
export function validateSetEffort(r){
 if(r.setType!==undefined&&!SET_TYPES.some(([id])=>id===r.setType))throw Error("Invalid set type");
 if(r.rir!==undefined&&(!Number.isInteger(r.rir)||r.rir<0||r.rir>5))throw Error("RIR must be 0–5 (5 means 5 or more)");
 if(r.rpe!==undefined&&(!Number.isInteger(r.rpe)||r.rpe<1||r.rpe>10))throw Error("RPE must be 1–10");
 return r;
}
export function effortFields(r){return Object.fromEntries(EFFORT_FIELDS.filter(k=>r[k]!==undefined).map(k=>[k,r[k]]))}
export function replaceSetEffort(record,field,value){
 if(!EFFORT_FIELDS.includes(field))throw Error("Unknown effort field");
 const next={...record};
 if(value===""||value==null)delete next[field];
 else next[field]=field==="setType"?value:Number(value);
 // RIR and RPE are alternative reports of one set's effort, not additive.
 if(value!==""&&value!=null&&field==="rir")delete next.rpe;
 if(value!==""&&value!=null&&field==="rpe")delete next.rir;
 return validateSetEffort(next);
}
export function effortBand(r){
 if(Number.isInteger(r.rir)&&r.rir>=0&&r.rir<=5)return r.rir<=3?"demanding":"lighter";
 if(Number.isInteger(r.rpe)&&r.rpe>=1&&r.rpe<=10)return r.rpe>=7?"demanding":"lighter";
 return "unknown";
}
export const isPracticeSet=r=>r.setType==="warmup"||r.setType==="technique";
export function includeTrainingSet(r,mode="all"){
 if(mode==="all")return true;
 if(isPracticeSet(r))return false;
 if(mode==="working")return true; // unclassified historical sets are included, flagged in coverage
 if(mode==="demanding")return effortBand(r)==="demanding";
 return false;
}
