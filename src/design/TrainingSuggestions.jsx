import React,{useMemo} from "react";
import {MUSCLE_GROUPS} from "./muscleTrainingModel.js";
import {goalTrainingSuggestions,progressionPrompt} from "./trainingSuggestionModel.js";
import "./MuscleTraining.css";
const round=n=>Number(n.toFixed(2));
const label=id=>MUSCLE_GROUPS.find(g=>g[0]===id)?.[1]||id;
const fmt=r=>r.loadType==="bodyweight"?r.reps+" reps":r.kg+" kg × "+r.reps+(r.loadType==="assisted"?" (assistance)":"");
function Prompt({result}){
 return <div className="ft-training-prompt"><strong>{({baseline:"Establish baseline",repeat:"Repeat & compare",review:"Review before progressing",reviewLoad:"Consider load progression",reviewReps:"Consider rep progression"})[result.kind]}</strong>{result.reference&&<small>Reference: {fmt(result.reference)} · {result.reference.day}</small>}{result.nextReps!=null&&<b>{result.nextReps} reps · same load</b>}<small>{result.message}</small></div>
}
export function ExerciseSuggestion({rows,name,loadType,day,before}){
 const p=useMemo(()=>progressionPrompt(rows,{name,loadType,to:day,before}),[rows,name,loadType,day,before]);
 return <details className="ft-training-suggestions"><summary>Progression suggestion</summary><Prompt result={p}/><small>Optional review only. Never push through pain or sacrifice form; no weights or sets are changed automatically.</small></details>
}
export default function GoalSuggestions({rows,goal,day}){
 const result=useMemo(()=>goalTrainingSuggestions(rows,goal,{day}),[rows,goal,day]);
 if(!result)return null;
 return <section className="ft-training-suggestions" aria-label="Goal training suggestions">
 <strong>Training focus</strong><small>Based on your chosen goal and recorded training, not a strength or recovery diagnosis.</small>
 <Prompt result={result.primary}/>
 <small>{result.matchingSets} target-lift sets recorded in the last 7 days.</small>
 {!result.hasHistory&&<small>No recorded gym history available yet.</small>}
 {!result.hasTargets&&<small>Set optional weekly muscle targets to prioritise coverage gaps. Otherwise the groups below are listed in template order, not ranked as weaknesses.</small>}
 {result.groups.map(g=><details className="ft-training-focus" key={g.id}><summary><span><b>{label(g.id)}</b><small>{g.role}</small></span><span>{round(g.exposure)}{g.target!==null?"/"+g.target:""}<small>weighted sets</small></span></summary>
 {g.target!==null&&<small>{g.deficit>0?round(g.deficit)+" below your chosen target":"Personal weekly target met"}</small>}
 {g.recentDemand>0&&<small>Recent demanding exposure: {round(g.recentDemand)} weighted sets in the last two calendar days. Check recovery before adding more.</small>}
 <small>Related exercise options</small>{g.options.map(e=><div className="ft-training-option" key={e.name}><b>{e.name}</b><small>{e.lastDay?"Last logged "+e.lastDay+" · "+fmt({kg:e.lastLoad,reps:e.lastReps,loadType:e.loadType}):"Not previously recorded"}</small>{e.recentlyUsed&&<small>Used in the last 7 days</small>}</div>)}</details>)}
 <small>Exercise options are not a prescription to add volume. The prompts use conservative app rules, not guaranteed progress. <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/">ACSM 2026 training guidance</a>.</small>
 </section>
}
