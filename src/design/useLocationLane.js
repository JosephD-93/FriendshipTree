import {useSyncExternalStore} from "react";
export const LOCATION_LANE_KEY="ft_daily_location_overlay_v1";
const EVENT="ft-location-lane-visibility";
let fallback=true;
function snapshot(){try{return localStorage.getItem(LOCATION_LANE_KEY)!=="off"}catch{return fallback}}
function subscribe(callback){window.addEventListener(EVENT,callback);window.addEventListener("storage",callback);return()=>{window.removeEventListener(EVENT,callback);window.removeEventListener("storage",callback)}}
export function toggleLocationLane(){fallback=!snapshot();try{localStorage.setItem(LOCATION_LANE_KEY,fallback?"on":"off")}catch{}window.dispatchEvent(new Event(EVENT))}
export function useLocationLane(){return useSyncExternalStore(subscribe,snapshot,()=>true)}
