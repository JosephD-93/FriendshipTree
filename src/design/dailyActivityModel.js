import {projectInterval,minuteOf,explicitInstant} from "./travelEvidenceProjection.js";
import {calendarDateKey,weekMinutes} from "./calendarWeek.js";
import {phoneSleepBlock} from "./phoneSleepModel.js";
export const defaults={up:"confirm",left:"postpone",right:"move",down:"scrap"};
export const labels={confirm:"Confirm",postpone:"Postpone",move:"Move",scrap:"Scrap",none:"Disabled"};
export const gestureMap=v=>Object.fromEntries(Object.entries(defaults).map(([k,a])=>[k,Object.hasOwn(labels,v?.[k])?v[k]:a]));
export function direction(dx,dy){if(Math.max(Math.abs(dx),Math.abs(dy))<45)return null;if(Math.abs(dx)>1.3*Math.abs(dy))return dx>0?"right":"left";if(Math.abs(dy)>1.3*Math.abs(dx))return dy>0?"down":"up";return null;}
export function shiftDay(day,n){const d=new Date(day+"T12:00:00");d.setDate(d.getDate()+n);return calendarDateKey(d);}
export function editable(e){return !e.device&&(e.nativeCalendarEventId==null||!!e.calendarOccurrence)&&e.id!=null;}
export function changeEvent(e,action,values={},stamp=new Date().toISOString()){
 if(!editable(e))return e;
 const snapshot=x=>({date:x.date,startTime:x.startTime,endTime:x.endTime,...(x.endDate?{endDate:x.endDate}:{}),plannerStatus:x.plannerStatus||"planned",...(x.title!==undefined?{title:x.title}:{})});
 const before=snapshot(e),next={...e};
 if(action==="restore"){const prior=e.plannerHistory?.at(-1)?.before;if(!prior)return e;Object.assign(next,prior);}
 else if(action==="scrap")next.plannerStatus="scrapped";
 else if(["confirm","move","postpone"].includes(action)){for(const k of ["date","startTime","endTime","endDate"])if(values[k]!=null)next[k]=values[k];if(values.date&&e.endDate&&values.endDate==null&&values.date!==e.date){const days=Math.round((Date.parse(e.endDate)-Date.parse(e.date))/86400000);next.endDate=shiftDay(values.date,days);}if(typeof values.title==="string"&&values.title.trim())next.title=values.title.trim();next.plannerStatus=action==="confirm"?"completed":"planned";if(next.startTime||next.endTime){const a=weekMinutes(next.startTime),b=weekMinutes(next.endTime);if(a===null||b===null||(next.endDate&&next.endDate<next.date)||((!next.endDate||next.endDate===next.date)&&b<=a))return e;}}
 else return e;
 return {...next,plannerHistory:[...(e.plannerHistory||[]),{action,before,after:snapshot(next),stamp}]};
}
// Edit locally owned ordinary calendar records without changing their completion status.
export function dailyActivityCanEdit(e){return !!e&&editable(e)&&e.nativeCalendarEventId==null&&!e.calendarOccurrence&&!e.schoolDay&&e.taskId==null&&!String(e.id).startsWith("task:");}
const timingSnapshot=e=>({date:e.date,endDate:e.endDate||e.date,startTime:e.startTime||"",endTime:e.endTime||""});
const timingDiff=(a,b)=>!!a&&!!b&&["date","endDate","startTime","endTime"].some(k=>timingSnapshot(a)[k]!==timingSnapshot(b)[k]);
export function dailyActivityDraftError(d){
 if(!d.title?.trim())return "Enter an activity name.";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date||"")||d.endDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.endDate)||d.endDate<d.date))return "Choose a valid date range.";
 const a=weekMinutes(d.startTime),b=weekMinutes(d.endTime);
 if(!d.startTime&&!d.endTime)return "";
 return a===null||b===null||((!d.endDate||d.endDate===d.date)&&b<=a)?"Choose a valid start and end time.":"";
}
export function editDailyActivity(e,draft,stamp=new Date().toISOString()){
 if(!dailyActivityCanEdit(e)||dailyActivityDraftError(draft))return e;
 const next={...e};
 for(const k of ["title","date","endDate","startTime","endTime","location","notes","peopleIds","shortTitle","dimensionId","dimensionIds","color"])if(Object.hasOwn(draft,k))next[k]=draft[k];
 next.title=next.title.trim();if(!next.endDate||next.endDate===next.date)delete next.endDate;
 if(!timingDiff(e,next))return next;
 const snapshot=x=>({...timingSnapshot(x),plannerStatus:x.plannerStatus||"planned",title:x.title});
 return {...next,plannerHistory:[...(e.plannerHistory||[]),{action:"edit",before:snapshot(e),after:snapshot(next),stamp}]};
}
// Retain every timing edit; hide quick initial corrections and group corrections
// within an hour of the preceding timing change, only in the display.
export function visibleActivityTimingHistory(e){
 const rows=(e?.plannerHistory||[]).filter(h=>timingDiff(h.before,h.after)&&Number.isFinite(Date.parse(h.stamp))).slice().sort((a,b)=>Date.parse(a.stamp)-Date.parse(b.stamp));
 const result=[];let previous=Date.parse(e?.createdAt);
 for(const row of rows){const time=Date.parse(row.stamp),separate=!Number.isFinite(previous)||time-previous>=3600000;
  if(separate)result.push({...row});
  else if(result.length)result[result.length-1]={...result[result.length-1],after:row.after,stamp:row.stamp};
  previous=time;
 }
 return result.filter(h=>timingDiff(h.before,h.after));
}
export function historyForDay(events,day){return events.flatMap(e=>(e.plannerHistory||[]).map((h,i)=>({...h,e,i})).filter(h=>h.before.date===day&&(h.action!=="confirm"||["date","startTime","endTime","title"].some(k=>h.before[k]!==h.after[k])))).sort((a,b)=>b.stamp.localeCompare(a.stamp));}
const minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60};
const dayOf=t=>calendarDateKey(new Date(t));
function duration(segs){let sum=0,end=-Infinity;for(const s of [...segs].sort((a,b)=>a.start-b.start)){sum+=Math.max(0,s.end-Math.max(end,s.start));end=Math.max(end,s.end);}return sum/60000;}
export function sleepBlocks(data,day,phoneEstimate=null,axis=null){
 const segments=(data?.sleepSegments||[]).map(s=>({start:axis?(explicitInstant(s.start)??NaN):Date.parse(s.start),end:axis?(explicitInstant(s.end)??NaN):Date.parse(s.end),state:String(s.state||"asleep").toLowerCase()})).filter(s=>Number.isFinite(s.start)&&s.end>s.start&&["asleep","light","deep","rem","sleeping"].includes(s.state)).sort((a,b)=>a.start-b.start);
 const groups=[];for(const s of segments){const last=groups.at(-1);if(last&&s.start-last.end<3600000){last.segs.push(s);last.end=Math.max(last.end,s.end);}else groups.push({start:s.start,end:s.end,segs:[s]});}
 if(axis){
  const visible=groups.map(g=>({g,view:projectInterval(axis,g.start,g.end)})).filter(x=>x.view);
  const candidates=visible.filter(({g,view})=>view.continuesFrom||minuteOf(view.startStamp)<360||duration(g.segs)>=180);
  // Prefer a completed night on this local date; a continuation remains visible
  // on the preceding date but is not another full night's recovery observation.
  const main=candidates.sort((a,b)=>Number(a.view.continuesTo)-Number(b.view.continuesTo)||duration(b.g.segs)-duration(a.g.segs))[0];
  return visible.map(({g,view})=>{
   const kind=g===main?.g?"sleep":"nap",mins=duration(g.segs),start=minuteOf(view.startStamp),end=view.end===axis.length?1440:minuteOf(view.endStamp),classified=duration(g.segs.filter(s=>["light","deep","rem"].includes(s.state)));
   const clipped=g.segs.map(s=>({...s,start:Math.max(s.start,view.startMs),end:Math.min(s.end,view.endMs)})).filter(s=>s.end>s.start);
   const flightPieces=(axis.flights||[]).flatMap(f=>clipped.map(s=>({start:Math.max(s.start,axis.startMs+f.start*60000),end:Math.min(s.end,axis.startMs+f.end*60000)})).filter(s=>s.end>s.start));
   return {id:"sleep:"+g.start,kind,start:Math.min(start,1439),end:Math.min(1440,Math.max(start+1,end)),travelElapsed:{start:view.start,end:view.end},bedtime:new Date(g.start).toISOString(),waketime:new Date(g.end).toISOString(),hours:Math.round(mins/30)/2,quality:classified>=mins*.8?Math.min(100,Math.round(100*duration(g.segs.filter(s=>["deep","rem"].includes(s.state)))/mins)):null,mins,dayMins:duration(clipped),flightMins:duration(flightPieces),continuesFrom:view.continuesFrom,continuesTo:view.continuesTo,countsAsNight:kind==="sleep"&&!view.continuesTo};
  }).filter(b=>b.kind==="sleep"||b.dayMins>=15||b.continuesFrom||b.continuesTo);

 }
 const today=groups.filter(g=>dayOf(g.end)===day);
 const main=today.filter(g=>dayOf(g.start)!==day||minute(g.start)<360).sort((a,b)=>duration(b.segs)-duration(a.segs))[0];
 const measured=today.map(g=>{const mins=duration(g.segs),kind=g===main?"sleep":"nap",end=minute(g.end),start=dayOf(g.start)===day?minute(g.start):0,classified=duration(g.segs.filter(s=>["light","deep","rem"].includes(s.state)));return {id:"sleep:"+g.start,kind,start:kind==="sleep"?Math.max(0,end-60):start,end,bedtime:new Date(g.start).toISOString(),waketime:new Date(g.end).toISOString(),hours:Math.round(mins/30)/2,quality:classified>=mins*.8?Math.min(100,Math.round(100*duration(g.segs.filter(s=>["deep","rem"].includes(s.state)))/mins)):null,mins};}).filter(b=>b.end>b.start&&(b.kind==="sleep"||b.mins>=15));
 if(measured.some(b=>b.kind==="sleep"))return measured;
 const fallback=phoneSleepBlock(phoneEstimate,day);return fallback?[fallback,...measured]:measured;
}
// The compact overnight summary does not occupy time on the grid or change its starting hour.
export function earlyCut(day,now,blocks,events){const candidates=[360,...blocks.filter(b=>b.kind!=="sleep").map(b=>b.start),...events.map(e=>weekMinutes(e.startTime)).filter(v=>v!==null)];if(now?.date===day)candidates.push(now.minute);return Math.max(0,Math.floor(Math.min(...candidates)/60)*60);}
export function revealedEarlyCut(baseCut,revealedHours){return Math.max(0,baseCut-60*Math.max(0,revealedHours));}

// Axis labels only: keep actual event times in 24-hour HH:mm format.
export function hourLabel(minutes,format="24"){const hour=Math.floor(minutes/60);return String(format==="12"?hour%12||12:hour);}
export function earlyHoursLabel(cut,format="24"){return cut>0?hourLabel((Math.ceil(cut/60)-1)*60,format)+"-":"";}

 // Hour rules are background guides: never draw through a running activity or
 // through a shared boundary between an ending and a starting activity.
export function showHourGridline(minute,cards){
 if(cards.some(c=>c.start<minute&&c.end>minute))return false;
 return !(cards.some(c=>c.end===minute)&&cards.some(c=>c.start===minute));
}

// One timed sleep card, not a separate header. A placeholder is the previous visible hour;
// a recorded sleep card ends at the recorded wake time, keeping the real minute scale.
export function dailySleepLayout(day,now,blocks,events,expanded=false){
 const mainSleep=blocks.find(b=>b.kind==="sleep")||null;
 const base=earlyCut(day,now,blocks,events);
 const start=mainSleep?mainSleep.start:Math.max(0,base-60);
 const end=mainSleep?mainSleep.end:Math.max(60,base);
 // Start at the exact sleep-card start, not the preceding whole hour.
 // Only retain earlier time when another activity or the live time requires it.
 const earlier=[...events.map(e=>weekMinutes(e.startTime)).filter(v=>v!==null),...blocks.filter(b=>b.kind!=="sleep").map(b=>b.start)];
 if(now?.date===day)earlier.push(now.minute);
 const earliest=Math.min(Infinity,...earlier);
 const collapsedCut=earliest<start?Math.max(0,Math.floor(earliest/60)*60):start;
 return {mainSleep,start,end,collapsedCut,cut:expanded?0:collapsedCut};
}
export function hourLabelMinute(hour,position="center"){return hour+(position==="boundary"?0:30);}
export function sleepControlHour(start,end,position="center"){
 const offset=position==="boundary"?0:30;
 return Math.max(0,Math.ceil((end-offset)/60)*60-60);
}

// The label positions are absolute clock positions, independent of sleep cards.
export function visibleHourLabels(cut,position="center"){
 return Array.from({length:25},(_,i)=>i*60).filter(m=>hourLabelMinute(m,position)>=cut&&hourLabelMinute(m,position)<=1440);
}

// The hourly timetable retains the sleep-sync placeholder; a condensed log shows recorded activities only.
export function visibleDailyCards(cards,{condensed=false,hasSleep=false,cut=0}={}){
 return cards.filter(c=>condensed?c.end>c.start&&(c.kind!=="main-sleep"||hasSleep):c.end>cut).sort((a,b)=>a.start-b.start||a.end-b.end);
}

// Vertical movement belongs to the native calendar scroller. Only a stationary
// tap or a deliberate horizontal swipe should open/change an activity.
export function activityPointerAction(dx,dy){if(Math.hypot(dx,dy)<=10)return "tap";const dir=direction(dx,dy);return dir==="left"||dir==="right"?dir:null;}

// Piecewise clock projection. A known overnight interval is folded, not removed:
// all awake time before and after it retains its original pixels per minute.
export function sleepTimeProjection(day,layout,expanded=false,scale=52/60){
 const {mainSleep,start:compactStart,end}=layout;
 let start=compactStart,known=false;
 if(mainSleep?.bedtime&&mainSleep?.waketime){
  const bed=new Date(mainSleep.bedtime),wake=new Date(mainSleep.waketime);
  if(Number.isFinite(+bed)&&Number.isFinite(+wake)&&bed<wake&&dayOf(wake)===day){
   start=dayOf(bed)<day?0:minute(bed);
   known=start>=0&&start<end;
  }
 }
 if(!known)start=compactStart;
 const cut=known?0:layout.cut;
 const duration=end-start,folded=known&&!expanded&&duration>60;
 const ratio=folded?60/duration:1;
 const at=m=>(m-cut-(folded?Math.max(0,Math.min(duration,m-start))*(1-ratio):0))*scale;
 const inverse=y=>{const v=y/scale+cut;if(!folded||v<=start)return v;if(v<start+60)return start+(v-start)/ratio;return v+duration-60;};
 const inside=m=>folded&&m>=start&&m<end;
 const span=(a,b)=>Math.max(0,at(b)-at(a));
 return {start,end,cut,known,folded,at,inverse,inside,span,height:at(1440)};
}
