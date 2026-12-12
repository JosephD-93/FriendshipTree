import {startProgress,advanceProgress,finishProgress,classifyStage,formatElapsed} from "../services/syncProgressModel.js";
import React,{useSyncExternalStore,useState,useEffect} from "react";
import "./SyncActivity.css";
import "./DailyActivityGrid.css";
export const SYNC_GROUPS=[["people","People and relationships"],["planner","Tasks and calendar"],["wellbeing","Mood and body composition"],["health","Sleep and health history"],["nutrition","Food and nutrition"],["habits","Habits and goals"],["adventure","Adventure corrections"],["journals","Film and series journal"],["preferences","Appearance and preferences"],["privateCalendar","Encrypted calendar"],["maps","Maps and location history"],["photos","Photos and associations"]];
let current=null;const listeners=new Set();
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
const snapshot=()=>current;
export function updateSyncActivity(patch){current={...current,...patch};listeners.forEach(fn=>fn());}
export function useSyncActivity(){return useSyncExternalStore(subscribe,snapshot,snapshot);}
export function startSyncActivity(account,selected){updateSyncActivity({...startProgress(selected),account,running:true,stage:"Preparing synchronisation",eta:null,finished:null});}
export function reportSyncStage(message,group){
 if(!current?.running)return;
 const activeGroup=group||current.group;
 const next=advanceProgress(current,{phase:classifyStage(message,activeGroup),group:activeGroup});
 updateSyncActivity({...next,stage:message,...(group&&group!==current.group?{eta:null,transfer:null}:{})});
}
export function finishSyncActivity(result){
 if(!current?.running)return null;
 const next=finishProgress(current);
 updateSyncActivity({...next,running:false,eta:null,finished:result});
 return next;
}
export function SyncActivityIndicator({account}){
 const activity=useSyncActivity(),[expanded,setExpanded]=useState(false),[hidden,setHidden]=useState(false),[now,setNow]=useState(Date.now);
 useEffect(()=>{if(!activity?.running)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[activity?.running]);
 useEffect(()=>{setHidden(false);setExpanded(false)},[activity?.running,activity?.finished]);
 useEffect(()=>{if(!activity?.finished||!activity.finished.ok||activity.finished.deferred)return;const t=setTimeout(()=>setHidden(true),5000);return()=>clearTimeout(t)},[activity?.finished]);
 if(!activity||activity.account!==account||hidden)return null;
 const group=SYNC_GROUPS.find(g=>g[0]===activity.group)?.[1];
 return <aside className={"ft-sync-float "+(activity.running?"running":activity.finished?.ok&&!activity.finished.deferred?"success":"attention")} aria-label="Synchronisation status">
 <button type="button" className="ft-sync-float-toggle" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}>
 <span className={activity.running?"ft-daily-sleep-shimmer":""}>{activity.running?(group||"Synchronising"):activity.finished?.label||"Sync finished"}</span><span>{expanded?"▾":"▴"}</span>
 </button>
 {activity.running&&<div className="ft-sync-float-caption" role="status">{activity.stage} · {formatElapsed(now-activity.startedAt)} elapsed{Number.isFinite(activity.eta)&&activity.eta>0?" · Transfer ~"+formatElapsed(activity.eta*1000)+" left":""}</div>}
 {expanded&&<div className="ft-sync-float-detail">{activity.running&&<progress aria-label="Completed sync categories" value={activity.done.length} max={activity.selected.length} style={{width:"100%"}}/>}{activity.selected.map(id=><div key={id}>{activity.done.includes(id)?"✓":activity.group===id&&activity.running?"◷":"○"} {SYNC_GROUPS.find(g=>g[0]===id)?.[1]||id}</div>)}{activity.finished&&<p>{activity.finished.message}</p>}</div>}
 {!activity.running&&<button type="button" className="ft-sync-dismiss" onClick={()=>setHidden(true)} aria-label="Dismiss sync status">×</button>}
 </aside>;
}
