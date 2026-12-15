// Small, user-directed experiments; outcomes are observations, not causal claims.
export const EXPERIMENTS_KEY="ft_personal_experiments_v1";
export function readExperiments(storage){try{const rows=JSON.parse(storage.getItem(EXPERIMENTS_KEY)||"[]");return Array.isArray(rows)?rows.filter(x=>x&&typeof x.id==="string"&&typeof x.question==="string"):[]}catch{return []}}
export function saveExperiments(storage,rows){storage.setItem(EXPERIMENTS_KEY,JSON.stringify(rows));return rows}
export function makeExperiment({question,change,observation,startDay},id=globalThis.crypto?.randomUUID?.()||"experiment-"+Date.now()+"-"+Math.random().toString(36).slice(2)){
 const q=String(question||"").trim(),c=String(change||"").trim();if(!q||!c)throw Error("Enter a question and something to try");
 return {id,question:q.slice(0,250),change:c.slice(0,500),observation:String(observation||"").trim().slice(0,500),startDay,status:"active",notes:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
}
export function addExperimentNote(rows,id,{day,text}){const value=String(text||"").trim();if(!value)throw Error("Write an observation");return rows.map(r=>r.id===id?{...r,notes:[...(r.notes||[]),{id:globalThis.crypto?.randomUUID?.()||"note-"+Date.now()+"-"+Math.random(),day,text:value.slice(0,1000)}],updatedAt:new Date().toISOString()}:r)}
export function closeExperiment(rows,id){return rows.map(r=>r.id===id?{...r,status:"completed",updatedAt:new Date().toISOString()}:r)}
