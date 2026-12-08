import {useEffect,useState} from "react";
import {getTimelineJourneys,ADVENTURE_EVENT} from "./adventureStorage.js";
export function useTimelineJourneys(day){
 const [state,setState]=useState({day,rows:[]});
 useEffect(()=>{let active=true,request=0;const load=()=>{const id=++request;getTimelineJourneys(day).then(rows=>{if(active&&id===request)setState({day,rows})}).catch(()=>{if(active&&id===request)setState({day,rows:[]})})};load();window.addEventListener(ADVENTURE_EVENT,load);return()=>{active=false;window.removeEventListener(ADVENTURE_EVENT,load)}},[day]);
 return state.day===day?state.rows:[];
}
