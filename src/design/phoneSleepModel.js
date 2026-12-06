import {calendarDateKey} from "./calendarWeek.js";
export function phoneSleepWindow(day){
 const from=new Date(day+"T18:00:00");from.setDate(from.getDate()-1);
 const to=new Date(day+"T12:00:00");return {from:+from,to:+to};
}
// A screen-off interval ending at an unlock is evidence of phone inactivity, not measured sleep.
export function estimatePhoneSleep(events,day,now=Date.now()){
 const {from,to}=phoneSleepWindow(day);
 const sorted=events.filter(e=>Number.isFinite(e.time)&&e.time>=from&&e.time<=Math.min(to,now)).sort((a,b)=>a.time-b.time);
 let off=null,firstUnlock=null,best=null;
 for(const e of sorted){
  if(e.type==="restart"){off=null;continue;}
  if(e.type==="off"){if(off===null)off=e.time;continue;}
  if(e.type!=="unlock")continue;
  const wake=new Date(e.time),minute=wake.getHours()*60+wake.getMinutes();
  if(calendarDateKey(wake)===day&&minute>=180&&minute<720){
   if(firstUnlock===null)firstUnlock=e.time;
   if(off!==null){const mins=Math.round((e.time-off)/60000);if(mins>=180&&mins<=840&&(!best||mins>best.mins))best={bedtime:new Date(off).toISOString(),waketime:wake.toISOString(),mins};}
  }
  off=null;
 }
 if(best)return {...best,estimated:true};
 if(firstUnlock!==null)return {bedtime:null,waketime:new Date(firstUnlock).toISOString(),mins:null,estimated:true};
 return null;
}
export function phoneSleepBlock(estimate,day){
 if(!estimate?.waketime)return null;
 const wake=new Date(estimate.waketime);if(!Number.isFinite(+wake)||calendarDateKey(wake)!==day)return null;
 const end=wake.getHours()*60+wake.getMinutes();if(end<=0)return null;
 return {id:"phone-sleep:"+day,kind:"sleep",start:Math.max(0,end-120),end,bedtime:estimate.bedtime||null,waketime:estimate.waketime,mins:estimate.mins??null,hours:estimate.mins==null?null:Math.round(estimate.mins/30)/2,quality:null,estimated:true};
}
