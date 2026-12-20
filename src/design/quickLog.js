import {markBackupMutation} from "../services/backupMutationJournal.js";
import {useEffect} from "react";
import {syncWidgetHaptics} from "./haptics.js";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {readMood,saveMood,MOOD_EVENT} from "./stateOfMind.js";
export const QUICK_LOG_KEY="ft_quick_log_v1",QUICK_LOG_EVENT="ft-quick-log-changed";
export const categories=[["drink","Drink"],["urine","Urine"],["meal","Meal"],["snack","Snack"],["alcohol","Alcohol"],["caffeine","Caffeine"],["thirst","Thirst"],["mood","Mood"],["energy","Energy"],["fatigue","Fatigue"],["soreness","Soreness"],["stress","Stress"],["bowel","Bowel"],["weight","Weight"],["medication","Medication"],["symptom","Symptom"],["activity","Activity"],["note","Note"]];
const validKinds=new Set(categories.map(([k])=>k));
const native=registerPlugin("QuickLog");
export const available=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("QuickLog");
export function readQuickLogs(storage=localStorage){try{const a=JSON.parse(storage.getItem(QUICK_LOG_KEY)||"[]");return Array.isArray(a)?a:[]}catch{return []}}
export function saveQuickLogs(rows,storage=localStorage){const before=storage.getItem(QUICK_LOG_KEY),raw=JSON.stringify(rows);storage.setItem(QUICK_LOG_KEY,raw);markBackupMutation(QUICK_LOG_KEY,before,raw,storage);if(typeof window!=="undefined")window.dispatchEvent(new Event(QUICK_LOG_EVENT))}
export function validLog(r){return typeof r?.id==="string"&&r.id.length>0&&validKinds.has(r.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)&&Number.isFinite(r.timestamp)}
export function mergeLogs(existing,incoming){const map=new Map(existing.filter(validLog).map(r=>[r.id,r]));for(const r of incoming.filter(validLog))if(!map.has(r.id))map.set(r.id,r);return [...map.values()].sort((a,b)=>b.timestamp-a.timestamp)}
let draining=null;
export function drainQuickLogs({strict=false}={}){
 if(!available())return Promise.resolve();
 if(!draining)draining=(async()=>{
  const {entries}=await native.read();if(!Array.isArray(entries))throw Error("Invalid quick-log queue");
  if(!entries.length)return;
  const ids=[],others=[];
  for(const r of entries.filter(validLog)){
   if(r.kind==="mood"){
    if(!readMood(localStorage).some(m=>m.id===r.id))saveMood(localStorage,{id:r.id,kind:"moment",day:r.day,time:r.time,mood:r.rating,note:r.note});
    if(!readMood(localStorage).some(m=>m.id===r.id))throw Error("Mood log write not verified");
    window.dispatchEvent(new Event(MOOD_EVENT));ids.push(r.id);
   }else others.push(r);
  }
  if(others.length){const raw=localStorage.getItem(QUICK_LOG_KEY),prior=raw===null?[]:JSON.parse(raw);if(!Array.isArray(prior)||!prior.every(validLog))throw Error("Existing quick logs require review; queue retained");saveQuickLogs(mergeLogs(prior,others));const verified=new Set(readQuickLogs().map(r=>r.id));if(others.some(r=>!verified.has(r.id)))throw Error("Quick-log write not verified");ids.push(...others.map(r=>r.id));}
  if(ids.length)await native.acknowledge({ids});
  if(entries.some(r=>!validLog(r)))throw Error("Some native quick logs need review; retained for retry");
 })().finally(()=>{draining=null});
 return strict?draining:draining.catch(e=>console.warn("Quick Log import retained for retry",e));
}
export function useQuickLogImport(){
 useEffect(()=>{syncWidgetHaptics();let gone=false,listener;const resume=()=>{if(document.visibilityState!=="hidden")void drainQuickLogs()};resume();document.addEventListener("visibilitychange",resume);window.addEventListener("focus",resume);const timer=setInterval(resume,15000);
 if(available())App.addListener("appStateChange",s=>{if(s.isActive)resume()}).then(l=>{if(gone)l.remove();else listener=l}).catch(()=>{});
 return()=>{gone=true;clearInterval(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("focus",resume);listener?.remove()};
 },[]);
}
export const openQuickLog=(kind,day)=>native.open({kind,day});
export const alcoholUnits=r=>Number.isFinite(r.ml)&&Number.isFinite(r.abv)?r.ml*r.abv/1000:null;

// Widget receives only preset configuration and palette, never historical records.
export const configureDrinkWidget=(presets,palette)=>native.configureDrinks({presets,palette:{habitIconMode:palette.habitIconMode||"original",text:palette.text,surface:palette.surface,accent:palette.accent,routine:palette.routine,social:palette.social,work:palette.work,health:palette.health}});
