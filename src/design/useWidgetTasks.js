import {useCallback,useEffect,useRef,useState} from "react";
import {useQuickLogImport} from "./quickLog.js";
import {registerPlugin,Capacitor} from "@capacitor/core";
import {App} from "@capacitor/app";
import {taskDelta,applyTaskDelta} from "./taskWidgetDelta.js";
import {filterPrivateTasks,readRecordRedactions} from "../services/privacyRecordRedaction.js";
import {materializeRoutines,readRoutines,TEMPLATE_EVENT} from "./taskRoutines.js";
import {taskDay} from "./taskOrganiser.js";
import {stageLiveLocationTasks,DISMISSED_KEY} from "./activityDetection.js";
import {readTemplates} from "./eventTemplates.js";
import {getPlaces,readArray,readEffectiveVisits,VISITS_KEY,LOCATION_EVENT} from "./locationHistory.js";
const generate=tasks=>{try{return stageLiveLocationTasks(materializeRoutines(tasks,readRoutines(localStorage),taskDay()),{templates:readTemplates(localStorage).filter(t=>t.kind==="task"),places:getPlaces(localStorage),visits:readEffectiveVisits(localStorage),dismissed:readArray(localStorage,DISMISSED_KEY)})}catch(e){console.warn("Routine generation skipped",e);return tasks}};

const native=registerPlugin("TaskWidget");
const localKey="ft_planner_tasks", snapshotKey="ft_task_widget_snapshot_v1";
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return Array.isArray(v)?v:fallback}catch{return fallback}}
function readSnapshot(){try{const v=JSON.parse(localStorage.getItem(snapshotKey));if(Array.isArray(v?.tasks)&&(v.baseline===null||Array.isArray(v.baseline)))return {...v,tasks:filterPrivateTasks(v.tasks),baseline:v.baseline===null?null:filterPrivateTasks(v.baseline)}}catch{}return {tasks:filterPrivateTasks(read(localKey,[])),baseline:null}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch(e){console.warn("Task widget cache:",e)}}
export default function useWidgetTasks(){
 useQuickLogImport();
 const [initial]=useState(readSnapshot);
 const [tasks,setState]=useState(initial.tasks);
 const current=useRef(tasks),baseline=useRef(initial.baseline),busy=useRef(false),again=useRef(false),mounted=useRef(false);
 const enabled=Capacitor.getPlatform()==="android";
 const publish=useCallback(next=>{next=filterPrivateTasks(next);if(baseline.current)baseline.current=filterPrivateTasks(baseline.current);current.current=next;save(snapshotKey,{tasks:next,baseline:baseline.current});save(localKey,next);if(mounted.current)setState(next)},[]);
 const sync=useCallback(async()=>{
  if(!enabled||!mounted.current)return;
  if(busy.current){again.current=true;return;}
  busy.current=true;
  try{
   do{
    again.current=false;
    const sent=filterPrivateTasks(current.current),previous=baseline.current;
    const delta=taskDelta(previous||[],sent);
    const removals=[...new Set([...delta.removals,...Object.keys(readRecordRedactions().ft_planner_tasks||{})])];const result=await native.exchange({seed:previous===null?sent:null,upserts:previous===null?[]:delta.upserts,removals});
    if(!Array.isArray(result.tasks))throw Error("Invalid task widget response");
    const pending=taskDelta(sent,current.current);
    baseline.current=filterPrivateTasks(result.tasks);
    const merged=filterPrivateTasks(applyTaskDelta(result.tasks,pending)),generated=generate(merged);publish(generated);
    if(pending.upserts.length||pending.removals.length||generated!==merged)again.current=true;
   }while(again.current&&mounted.current);
  }catch(e){console.warn("Task widget sync failed; local changes retained",e)}
  finally{busy.current=false;}
 },[enabled,publish]);
 const setTasks=useCallback(update=>{
  const next=typeof update==="function"?update(current.current):update;
  publish(generate(next));void sync();
 },[publish,sync]);
 useEffect(()=>{
  mounted.current=true;publish(generate(current.current));void sync();
  const resume=()=>{if(document.visibilityState!=="hidden"){const next=generate(current.current);if(next!==current.current)publish(next);void sync()}};
  window.addEventListener(TEMPLATE_EVENT,resume);window.addEventListener(LOCATION_EVENT,resume);const timer=setInterval(resume,60000);
  document.addEventListener("visibilitychange",resume);window.addEventListener("focus",resume);
  let disposed=false,listener;
  if(enabled)App.addListener("appStateChange",({isActive})=>{if(isActive)void sync()}).then(l=>{if(disposed)l.remove();else listener=l}).catch(()=>{});
  return()=>{disposed=true;mounted.current=false;clearInterval(timer);window.removeEventListener(TEMPLATE_EVENT,resume);window.removeEventListener(LOCATION_EVENT,resume);document.removeEventListener("visibilitychange",resume);window.removeEventListener("focus",resume);listener?.remove()};
 },[enabled,sync,publish]);
 const cloud={get:()=>current.current,prepare:async()=>{if(!enabled)return;await sync();if(busy.current)throw Error("Task widget exchange is in progress; retry when finished");},apply:(records,expected)=>{if(JSON.stringify(current.current)!==JSON.stringify(expected))throw Error("Local tasks changed; retry");publish(records);void sync();}};
 return [tasks,setTasks,cloud];
}
