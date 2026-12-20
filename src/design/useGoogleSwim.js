import {useEffect,useRef,useState} from "react";
import {readGoogleHistory,syncGoogleSwim,HEALTH_EVENT,VERIFIED_KEY} from "./googleHealthSync.js";
import {matchGoogleSwim} from "./googleSwim.js";
export function useGoogleSwim(w,day,enabled){
 const [history,setHistory]=useState(readGoogleHistory),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),generation=useRef(0);
 useEffect(()=>{const update=()=>setHistory(readGoogleHistory());window.addEventListener(HEALTH_EVENT,update);window.addEventListener("storage",update);return()=>{window.removeEventListener(HEALTH_EVENT,update);window.removeEventListener("storage",update)}},[]);
 async function refresh(interactive=false,historyDays=1){if(!enabled||!day)return;const id=++generation.current;setBusy(true);setStatus("");try{const r=await syncGoogleSwim(day,{interactive,historyDays});if(id!==generation.current)return;const count=r.days?Object.values(r.days).reduce((n,a)=>n+a.length,0):r.swims.length;setStatus(historyDays===30?count+" recorded swims returned in the 30-day period"+(r.lengthsAvailable?".":"; individual lengths unavailable.") : !count?"No recorded Google Health swimming session returned for this date.":!r.lengthsAvailable?"Swim summaries available; individual lengths unavailable.":"Google Health refreshed. Only available recorded measurements are shown.");}catch(e){if(id===generation.current)setStatus(e.message||"Swimming data unavailable")}finally{if(id===generation.current)setBusy(false)}}
 useEffect(()=>{if(enabled&&day&&localStorage.getItem(VERIFIED_KEY))void refresh(false);return()=>{generation.current++}},[enabled,day,w.id]);
 return {record:enabled?matchGoogleSwim(w,history[day]?.swims):null,days:Object.keys(history).filter(d=>history[d]?.swims?.length),history:enabled?Object.values(history).flatMap(r=>Array.isArray(r?.swims)?r.swims:[]):[],busy,status,refresh};
}
