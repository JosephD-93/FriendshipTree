import {useCallback,useEffect,useRef,useState} from "react";
import {registerPlugin,Capacitor} from "@capacitor/core";
import {App} from "@capacitor/app";

const native=registerPlugin("TaskWidget");
const localKey="ft_planner_tasks", baselineKey="ft_task_widget_baseline_v1";
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem(key));return Array.isArray(v)?v:fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch(e){console.warn("Task widget cache:",e)}}
export function taskDelta(before,after){
 const old=new Map(before.map(t=>[t.id,t])),next=new Map(after.map(t=>[t.id,t]));
 return {upserts:after.filter(t=>JSON.stringify(old.get(t.id))!==JSON.stringify(t)),removals:before.filter(t=>!next.has(t.id)).map(t=>t.id)};
}
export function applyTaskDelta(tasks,{upserts,removals}){
 const removed=new Set(removals),map=new Map(tasks.filter(t=>!removed.has(t.id)).map(t=>[t.id,t]));
 for(const t of upserts)map.set(t.id,t);
 return [...map.values()];
}
export default function useWidgetTasks(){
 const [tasks,setState]=useState(()=>read(localKey,[]));
 const current=useRef(tasks),baseline=useRef(read(baselineKey,null)),busy=useRef(false),again=useRef(false),mounted=useRef(false);
 const enabled=Capacitor.getPlatform()==="android";
 const publish=useCallback(next=>{current.current=next;save(localKey,next);if(mounted.current)setState(next)},[]);
 const sync=useCallback(async()=>{
  if(!enabled||!mounted.current)return;
  if(busy.current){again.current=true;return;}
  busy.current=true;
  try{
   do{
    again.current=false;
    const sent=current.current,previous=baseline.current;
    const delta=taskDelta(previous||[],sent);
    const result=await native.exchange({seed:previous===null?sent:null,...(previous===null?{upserts:[],removals:[]}:delta)});
    if(!Array.isArray(result.tasks))throw Error("Invalid task widget response");
    const pending=taskDelta(sent,current.current);
    baseline.current=result.tasks;
    save(baselineKey,result.tasks);
    publish(applyTaskDelta(result.tasks,pending));
    if(pending.upserts.length||pending.removals.length)again.current=true;
   }while(again.current&&mounted.current);
  }catch(e){console.warn("Task widget sync failed; local changes retained",e)}
  finally{busy.current=false;}
 },[enabled,publish]);
 const setTasks=useCallback(update=>{
  const next=typeof update==="function"?update(current.current):update;
  publish(next);void sync();
 },[publish,sync]);
 useEffect(()=>{
  mounted.current=true;void sync();
  const resume=()=>{if(document.visibilityState!=="hidden")void sync()};
  document.addEventListener("visibilitychange",resume);window.addEventListener("focus",resume);
  let disposed=false,listener;
  if(enabled)App.addListener("appStateChange",({isActive})=>{if(isActive)void sync()}).then(l=>{if(disposed)l.remove();else listener=l}).catch(()=>{});
  return()=>{disposed=true;mounted.current=false;document.removeEventListener("visibilitychange",resume);window.removeEventListener("focus",resume);listener?.remove()};
 },[enabled,sync]);
 return [tasks,setTasks];
}
