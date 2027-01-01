// Absolute deadlines avoid accumulating JS timer drift. No interval completion creates a journal set.
const integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
export const INTERVAL_MODES=[["hold","Hold / countdown"],["tabata","Tabata"],["superset","Timed superset"],["circuit","Timed circuit"],["custom","Work / rest"]];
export function intervalPhases(raw){
 const mode=raw.mode,work=Number(raw.work),rest=Number(raw.rest),roundRest=Number(raw.roundRest),rounds=mode==="hold"?1:Number(raw.rounds);
 if(!INTERVAL_MODES.some(([id])=>id===mode)||!integer(work,1,3600)||!integer(rest,0,600)||!integer(roundRest,0,600)||!integer(rounds,1,12))throw Error("Choose valid timer durations and 1–12 rounds.");
 const stations=mode==="superset"||mode==="circuit"?String(raw.stations||"").split(/\r?\n/).map(s=>s.trim().slice(0,80)).filter(Boolean):[mode==="hold"?"Hold":"Work"];
 if(mode==="superset"&&stations.length!==2||mode==="circuit"&&(stations.length<2||stations.length>8))throw Error("Enter two superset exercises or 2–8 circuit stations, one per line.");
 const phases=[];let end=0;const add=(label,seconds,round,kind)=>{if(seconds===0)return;const start=end;end+=seconds;phases.push({label,seconds,round,kind,start,end})};
 for(let r=1;r<=rounds;r++)for(let i=0;i<stations.length;i++){add(stations[i],work,r,"work");if(i<stations.length-1)add("Transition / rest",rest,r,"rest");else if(r<rounds)add("Rest",stations.length===1?rest:roundRest,r,"rest");else if(mode==="tabata")add("Rest",rest,r,"rest");}
 if(phases.length>100||end>7200)throw Error("Use at most 100 phases and two hours per timer.");
 return phases;
}
export function intervalState(run,now=Date.now()){if(!run||!Number.isFinite(run.startMs)||!Array.isArray(run.phases)||!run.phases.length)return null;
 const elapsed=(now-run.startMs)/1000;if(elapsed<0)return {index:-1,label:"Get ready",remaining:Math.ceil(-elapsed),done:false,kind:"ready"};
 const index=run.phases.findIndex(p=>elapsed<p.end);if(index<0)return {index:run.phases.length,label:"Finished",remaining:0,done:true,kind:"done"};
 const p=run.phases[index];return {...p,index,remaining:Math.max(0,Math.ceil(p.end-elapsed)),done:false};
}
export const WORKOUT_TIMER_KEY="ft_workout_interval_timer_v1";
export function readWorkoutTimer(storage=globalThis.localStorage){try{const r=JSON.parse(storage?.getItem(WORKOUT_TIMER_KEY)||"null");if(!r||typeof r.workoutId!=="string"||!Number.isFinite(r.startMs)||!Array.isArray(r.phases)||!r.phases.length||r.phases.length>100||!Array.isArray(r.alertIds))return null;return r}catch{return null}}
export function writeWorkoutTimer(run,storage=globalThis.localStorage){if(run)storage.setItem(WORKOUT_TIMER_KEY,JSON.stringify(run));else storage.removeItem(WORKOUT_TIMER_KEY);}
export function timerNotifications(run,baseId){return run.phases.map((p,i)=>({id:baseId+i,title:"FriendshipTree workout timer",body:i===run.phases.length-1?"Timer finished":run.phases[i+1].kind==="rest"?"Rest": "Next: "+run.phases[i+1].label,schedule:{at:new Date(run.startMs+p.end*1000)},channelId:"ft-workout-timer-alerts"}));}
