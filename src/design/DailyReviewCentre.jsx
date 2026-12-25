import React,{useEffect,useMemo,useState} from "react";
import {createPortal} from "react-dom";
import {readQuickLogs,QUICK_LOG_EVENT} from "./quickLog.js";
import {readExerciseRows,EXERCISE_EVENT} from "./exerciseJournal.js";
import {weekTime} from "./calendarWeek.js";
import {dailyReconstruction} from "./dailyReconstruction.js";
import {reconstructionSnapshot} from "./reconstructionSnapshot.js";
import {Capacitor} from "@capacitor/core";
import {Filesystem,Directory,Encoding} from "@capacitor/filesystem";
import {readSleepArchive,mergeSleepSegments} from "./sleepArchive.js";
import ReconstructionTimeline from "./ReconstructionTimeline.jsx";

import "./DailyReviewCentre.css";
const KEY="ft_daily_review_deferred_local_v1";
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch{return {}}};
const time=r=>weekTime(r.start)+(r.end>r.start?"–"+weekTime(r.end):"");

export default function DailyReviewCentre({day,records,social,travel,wallet,places,healthData,photos,tasks,events,people,onRecord,onSocial,onStage,onConfirmTask,onConfirmEvent,onConfirmWorkoutEvent,onConfirmRecords,onConfirmSocial,exportTarget,canConfirmRecords=true,foodDiary=[],fullScreen=false,onExpand,onCollapse,activeRecordId,joining=false,onCancelJoin,editorOpen=false,externalNotice="",renderCompactRecord,compactTheme,multiActive=false,onSelectRecords,multiNotice=""}){
 const [deferred,setDeferred]=useState(()=>read()[day]||[]),[notice,setNotice]=useState("");
 const [snapshot,setSnapshot]=useState(null),[exportBusy,setExportBusy]=useState(false);
 useEffect(()=>{setSnapshot(null)},[day]);
 const [foodLogs,setFoodLogs]=useState(readQuickLogs),[exerciseRows,setExerciseRows]=useState(readExerciseRows);
 useEffect(()=>{const refresh=()=>{setFoodLogs(readQuickLogs());setExerciseRows(readExerciseRows())};for(const e of [QUICK_LOG_EVENT,EXERCISE_EVENT,"storage","focus"])window.addEventListener(e,refresh);return()=>{for(const e of [QUICK_LOG_EVENT,EXERCISE_EVENT,"storage","focus"])window.removeEventListener(e,refresh)}},[]);
 const model=useMemo(()=>dailyReconstruction({day,records,social,travel,wallet,places,healthData,photos,tasks,events,foodLogs,foodDiary,exerciseRows,sleepSegments:mergeSleepSegments(readSleepArchive(localStorage)[day]||[],healthData?.sleepSegments||[])}),[day,records,social,travel,wallet,places,healthData,photos,tasks,events,foodLogs,foodDiary,exerciseRows]);
 const todo=model.queue.filter(r=>!deferred.includes(r.id)),later=model.queue.filter(r=>deferred.includes(r.id));
 const defer=(id,remove=false)=>{try{const all=read(),old=all[day]||[],next=remove?old.filter(x=>x!==id):[...new Set([...old,id])];localStorage.setItem(KEY,JSON.stringify({...all,[day]:next}));setDeferred(next);setNotice(remove?"Restored to review.":"Deferred for this day. Original evidence retained.")}catch(e){setNotice(e.message)}};
 const restore=()=>{try{const all=read();delete all[day];localStorage.setItem(KEY,JSON.stringify(all));setDeferred([])}catch(e){setNotice(e.message)}};
 const open=r=>{if(r.socialId)onSocial(r.social);else if(r.recordId)onRecord(r.recordId)};
 const act=r=>{try{if(r.kind==="workoutEvent"){if(!onConfirmWorkoutEvent)throw Error("Event editing unavailable");if(window.confirm("Confirm that "+r.title+" took place? The calendar times will stay unchanged.")){onConfirmWorkoutEvent(r);setNotice("Confirmation requested. Check the calendar event.")}}else if(r.kind==="pendingTask"||r.kind==="pendingEvent"){if(window.confirm("Confirm that "+r.title+" actually took place at "+time(r)+"?")){(r.kind==="pendingTask"?onConfirmTask:onConfirmEvent)(r.targetId);setNotice("Activity confirmed.")}}else if(r.kind==="suggestion"){if(window.confirm("Add "+r.title+" to the timeline as planned, awaiting confirmation?")){onStage(r.candidate);setNotice("Added for confirmation.")}}else open(r)}catch(e){setNotice(e.message)}};
 const capture=()=>{try{const capturedAt=new Date().toISOString(),version=typeof __FRIENDSHIPTREE_VERSION__==="undefined"?"unknown":__FRIENDSHIPTREE_VERSION__;const next=reconstructionSnapshot({day,model,records,deferred,appVersion:version,capturedAt});setSnapshot(next);setNotice("Snapshot ready. Review its contents before sharing.")}catch(e){setNotice(e.message)}};
 const shareSnapshot=async()=>{if(!snapshot||exportBusy)return;setExportBusy(true);const name="FriendshipTree-reconstruction-"+snapshot.day+"-"+snapshot.capturedAt.replace(/[^0-9]/g,"")+".json",json=JSON.stringify(snapshot,null,2);try{
  const file=new File([json],name,{type:"application/json"});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});setNotice("Share completed.");return}catch(e){if(e.name==="AbortError")return;}}
  if(Capacitor.isNativePlatform()){await Filesystem.writeFile({path:name,data:json,directory:Directory.Documents,encoding:Encoding.UTF8});setNotice("Saved to Documents: "+name);return;}
  const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);setNotice("Download requested. If unavailable, copy the JSON below.");
 }catch(e){setNotice("File export unavailable: "+(e.message||String(e))+". Copy the JSON below instead.")}finally{setExportBusy(false)}};
 return <section className={"ft-daily-review-centre ft-location-edit"+(fullScreen?" recon-workspace":"")}>
 {exportTarget&&createPortal(<details className="ft-location-edit ft-recon-export"><summary>Export day for reconstruction testing</summary><small>Read-only snapshot of the selected day, including all timeline entries, current groups, unresolved items and coverage. It includes names, times and source labels, but not image files, GPS coordinates, message bodies or nested personal records. Keep the file private or share it only with someone you trust.</small><button type="button" disabled={exportBusy} onClick={capture}>{snapshot?"Refresh snapshot":"Prepare day snapshot"}</button>{snapshot&&<><small>{snapshot.day} · {snapshot.counts.entries} entries · {snapshot.counts.groups} groups · {snapshot.counts.review} to review · {snapshot.counts.deferred} deferred</small><button type="button" disabled={exportBusy} onClick={shareSnapshot}>{exportBusy?"Exporting…":"Share / save JSON"}</button><details><summary>View / copy exported JSON</summary><textarea aria-label="Reconstruction snapshot JSON" readOnly rows={8} style={{width:"100%",boxSizing:"border-box"}} value={JSON.stringify(snapshot,null,2)} onFocus={e=>e.target.select()}/><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(JSON.stringify(snapshot,null,2));setNotice("Snapshot copied.")}catch{setNotice("Select the JSON text and copy manually.")}}}>Copy JSON</button></details></>}</details>,exportTarget)}
 <ReconstructionTimeline key={day} day={day} renderCompactRecord={renderCompactRecord} compactTheme={compactTheme} multiActive={multiActive} onSelectRecords={onSelectRecords} multiNotice={multiNotice} fullScreen={fullScreen} onExpand={onExpand} onCollapse={onCollapse} activeRecordId={activeRecordId} joining={joining} onCancelJoin={onCancelJoin} editorOpen={editorOpen} externalNotice={externalNotice} model={model} records={records} places={places} onOpen={open} onReview={act} onConfirmRecords={onConfirmRecords} onConfirmSocial={onConfirmSocial} canConfirmRecords={canConfirmRecords} reviewQueue={todo} deferredCount={later.length} onDefer={id=>defer(id)} onRestoreDeferred={restore} />{notice&&<small role="status">{notice}</small>}</section>
}
