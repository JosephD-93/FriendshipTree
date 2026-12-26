import {useSyncExternalStore} from "react";
let snapshot=null;const listeners=new Set();
export function publishCalendarWeather(value){if(snapshot?.day===value?.day&&snapshot?.kind===value?.kind)return;snapshot=value;listeners.forEach(fn=>fn());}
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
const read=()=>snapshot;
export function useCalendarWeather(){return useSyncExternalStore(subscribe,read,()=>null);}
