import {calendarEventsOnDay,continuationLabel} from "./eventEditor.js";
import {calendarDateKey,weekTime} from "./calendarWeek.js";
import {historicalTravelDay} from "./historicalTravelDay.js";
import {mergeSleepSegments} from "./sleepArchive.js";
const MIN=60000,DAY=86400000;
const dateShift=(day,n)=>new Date(Date.parse(day+"T00:00:00Z")+n*DAY).toISOString().slice(0,10);
const clampMinute=m=>Math.max(0,Math.min(1440,Math.round(m)));
const localMinute=ms=>{const d=new Date(ms);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60;};
const asleep=s=>["asleep","light","deep","rem","sleeping"].includes(String(s.state||"asleep").toLowerCase());
export function sleepCalendarSlices(archive,day,axis=null,latest=[]){
 const dayStart=axis?.startMs??+new Date(day+"T00:00:00"),dayEnd=axis?.endMs??+new Date(dateShift(day,1)+"T00:00:00");
 if(!Number.isFinite(dayStart)||!Number.isFinite(dayEnd))return [];
 const records=mergeSleepSegments(...[-2,-1,0,1,2].map(n=>archive?.[dateShift(day,n)]||[]),latest).filter(asleep);
 const groups=[];for(const s of records){const a=Date.parse(s.start),b=Date.parse(s.end),last=groups.at(-1);if(last&&a-last.end<3600000){last.end=Math.max(last.end,b);last.segments.push([a,b]);}else groups.push({start:a,end:b,segments:[[a,b]]});}
 return groups.filter(g=>g.start<dayEnd&&g.end>dayStart).map(g=>{
 const a=Math.max(dayStart,g.start),b=Math.min(dayEnd,g.end),continuesFrom=g.start<a,continuesTo=g.end>b;
 const start=a===dayStart?0:clampMinute(axis?axis.wallAt(axis.elapsedAt(a)):localMinute(a)),end=b===dayEnd?1440:clampMinute(axis?axis.wallAt(axis.elapsedAt(b)):localMinute(b));
 let mins=0,until=a;for(const [s,e] of g.segments){const lo=Math.max(s,a,until),hi=Math.min(e,b);if(hi>lo){mins+=(hi-lo)/MIN;until=hi;}}
 return {id:"sleep:"+g.start,kind:"sleep",title:"Sleep",start,end,mins,continuesFrom,continuesTo,bedtime:new Date(g.start).toISOString(),waketime:new Date(g.end).toISOString(),...(axis?{travelElapsed:{start:axis.elapsedAt(a),end:axis.elapsedAt(b)}}:{})};
 }).filter(g=>g.mins>=15||g.continuesFrom||g.continuesTo);
}
function overviewEvent(c,day,color,source,start,end){
 const valid=end>start;
 return {id:source+":"+c.id,date:day,title:c.title,color,startTime:valid?weekTime(clampMinute(start)):null,endTime:valid?weekTime(clampMinute(end)):null,continuesFrom:!!c.continuesFrom,continuesTo:!!c.continuesTo,overviewOnly:true,overviewSource:source,detail:valid?c.detail:"Open Daily for local clock changes"};
}
// Fixed civil-day overviews retain the same date/continuation flags as Daily.
// They do not fabricate a duration when a clock change reverses wall time.
export function calendarOverviewDay({index,spanning=[],day,travelRows=[],sleepArchive={},palette={}}){
 const events=calendarEventsOnDay(index,day,spanning),mid=Date.parse(day+"T00:00:00Z"),near=travelRows.some(r=>r.type!=="timezone"&&Number.isFinite(r.startMs)&&r.startMs<mid+3*DAY&&r.endMs>mid-2*DAY);
 const sleepNear=[-2,-1,0,1,2].some(n=>sleepArchive?.[dateShift(day,n)]?.length);
 const axis=(near||sleepNear&&travelRows.length)?historicalTravelDay(travelRows,day):null,exact=axis&&!axis.fallback?axis:null;
 const transport=(axis?[...(axis.flights||[]),...(axis.itinerary||[])]:[]).map(c=>overviewEvent(c,day,palette.surface||palette.accent,"travel",exact?c.continuesFrom?0:exact.wallAt(c.start):c.start,exact?c.continuesTo||c.end===exact.length?1440:exact.wallAt(c.end):c.end));
 const sleep=sleepCalendarSlices(sleepArchive,day,exact).map(c=>overviewEvent(c,day,palette.health||palette.accent,"sleep",c.start,c.end));
 return [...events,...transport,...sleep];
}
