import {useEffect} from "react";
import {stageLiveLocationEvents,DISMISSED_KEY} from "./activityDetection.js";
import {readTemplates} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {getPlaces,readArray,readEffectiveVisits,VISITS_KEY,LOCATION_EVENT} from "./locationHistory.js";
export default function useLocationEvents(setEvents){
 useEffect(()=>{
  const refresh=()=>{try{
   const templates=readTemplates(localStorage).filter(t=>t.kind==="event"&&t.locationTriggered);
   if(!templates.length)return;
   const input={templates,places:getPlaces(localStorage),visits:readEffectiveVisits(localStorage),dismissed:readArray(localStorage,DISMISSED_KEY)};
   setEvents(events=>stageLiveLocationEvents(events,input));
  }catch(e){console.warn("Location event generation skipped",e)}};
  refresh();window.addEventListener(TEMPLATE_EVENT,refresh);window.addEventListener(LOCATION_EVENT,refresh);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
  const timer=setInterval(refresh,60000);
  return()=>{clearInterval(timer);window.removeEventListener(TEMPLATE_EVENT,refresh);window.removeEventListener(LOCATION_EVENT,refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)};
 },[setEvents]);
}
