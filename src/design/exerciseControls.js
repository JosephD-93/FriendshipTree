import {useEffect} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {writeExerciseRows,readExerciseRowsStrict} from "./exerciseJournal.js";
import {mergeQueuedExerciseRows} from "./exerciseControlsModel.js";
const native=registerPlugin("ExerciseControls");
export const exerciseControlsAvailable=()=>Capacitor.getPlatform()==="android";
export const workoutControlsStatus=()=>native.status();
export const consumeWorkoutResume=()=>native.consumeResume();
export const startWorkoutControls=config=>native.start({config});
export const configureWorkoutControls=config=>native.configure({config});
export const updateWorkoutTechnique=config=>native.updateTechnique(config);
export const setWorkoutPresentation=full=>native.presentation({full});
export const showWorkoutControls=()=>native.show();
export const finishWorkoutControls=()=>native.finish();
let draining=null;
export function drainExerciseControls(){if(!exerciseControlsAvailable())return Promise.resolve();if(draining)return draining;draining=(async()=>{const {entries}=await native.read();if(!Array.isArray(entries))throw Error("Invalid workout queue");if(!entries.length)return;const old=readExerciseRowsStrict(),merged=mergeQueuedExerciseRows(old,entries);if(merged.rows.length!==old.length)writeExerciseRows(merged.rows);const verified=new Set(readExerciseRowsStrict().map(r=>r.id));if(!merged.ack.every(id=>verified.has(id)))throw Error("Workout journal write not verified");await native.acknowledge({ids:merged.ack});})().finally(()=>{draining=null});return draining;}
export function useExerciseControlsImport(){useEffect(()=>{if(!exerciseControlsAvailable())return;let gone=false,listener;const resume=()=>{if(document.visibilityState!=="hidden")drainExerciseControls().catch(e=>console.warn("Workout queue retained",e));};resume();document.addEventListener("visibilitychange",resume);window.addEventListener("focus",resume);const timer=setInterval(resume,5000);App.addListener("appStateChange",s=>{if(s.isActive)resume()}).then(l=>{if(gone)l.remove();else listener=l}).catch(()=>{});return()=>{gone=true;clearInterval(timer);document.removeEventListener("visibilitychange",resume);window.removeEventListener("focus",resume);listener?.remove()};},[]);}
