import {useSyncExternalStore} from "react";
const KEY="ft_daily_symptom_lane_v1",EVENT="ft-daily-symptom-lane";
let fallback=true;
const read=()=>{try{return localStorage.getItem(KEY)!=="off"}catch{return fallback}};
const subscribe=fn=>{window.addEventListener(EVENT,fn);window.addEventListener("storage",fn);return()=>{window.removeEventListener(EVENT,fn);window.removeEventListener("storage",fn)}};
export function setSymptomLane(value){fallback=!!value;try{localStorage.setItem(KEY,fallback?"on":"off")}catch{}window.dispatchEvent(new Event(EVENT))}
export function useSymptomLane(){return useSyncExternalStore(subscribe,read,()=>true)}
