import {calendarDateKey,weekMinutes,weekTime} from "./calendarWeek.js";
import {isLocationActivity} from "./taskOrganiser.js";
import {journalMinute} from "./journalEntryModel.js";

export const timelineCategories=[["calendar","Calendar"],["social","Social"],["fitness","Fitness"],["health","Health"],["tasks","Tasks"],["journal","Journal"]];
const list=value=>Array.isArray(value)?value:[];
const localStamp=value=>{
  if(typeof value!=="string"||!value)return null;
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return {day:value,minute:null};
  const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;
  return {day:calendarDateKey(d),minute:d.getHours()*60+d.getMinutes()};
};
const validNumber=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function lifeTimeline({day,events=[],birthdays=[],people=[],photos=[],notes={},tasks=[],healthData={},foodDiaryEntries=[],healthLists=[],habits={}}){
  const rows=new Map();
  const add=(id,category,title,minute,detail,source,status)=>{if(!rows.has(id))rows.set(id,{id,category,title,minute,detail,source,status});};
  const names=ids=>list(ids).map(id=>people.find(p=>p.id===id)?.label).filter(Boolean).join(", ");
  for(const e of events){
    const minute=weekMinutes(e.startTime),end=weekMinutes(e.endTime);
    const title=e.title||"Calendar event";
    add("event:"+String(e.id??[title,e.startTime,e.endTime,e.location].join("|")),"calendar",title,minute,[end!==null?"Until "+weekTime(end):"",e.location,names(e.peopleIds||e.nodeIds),e.notes].filter(Boolean).join(" · "),e.device?"Device calendar":"FriendshipTree calendar",e.plannerStatus==="completed"?"Completed":"Scheduled");
  }
  for(const p of birthdays)add("birthday:"+p.id,"social",(p.label||"Someone")+"'s birthday",null,"","FriendshipTree","Occasion");
  for(const t of tasks){
    if(t.scrapped)continue;
    if(isLocationActivity(t)){
      const date=t.done?t.completedDay:t.scheduledDay||t.preferred||t.assignedDay;
      if(date!==day)continue;
      const start=weekMinutes(t.time),end=start===null?null:Math.min(1439,start+(Number(t.durationMinutes)||30));
      add("task:"+t.id,"calendar",t.text||"Detected activity",start,[end!==null?"Until "+weekTime(end):"",t.notes].filter(Boolean).join(" · "),"Location detection",t.done?"Completed":"Awaiting confirmation");
    }else if(t.done&&t.completedDay===day){
      const stamp=localStamp(t.completedAt);
      add("task:"+t.id,"tasks",t.text||"Completed task",stamp?.day===day?stamp.minute:null,t.notes||"","FriendshipTree","Completed");
    }
  }
  for(const n of list(notes?.journal)){
    if(n.private&&n.hideMarker)continue;
    add("journal:"+String(n.id??n.text),"journal",n.private?"Protected journal entry":n.text||"Journal entry",journalMinute(n,day),"","FriendshipTree","Logged");
  }
  for(const p of photos){
    const stamp=localStamp(p.captureDate||p.takenAt||p.dateTaken);
    const minute=p.sourceType==="daily-journal"||stamp?.day!==day?null:stamp.minute;
    add("photo:"+String(p.key??p.id??p.captureDate??p.date),"social","Photo",minute,names(p.taggedNodeIds)||"","FriendshipTree gallery","Saved");
  }
  for(const f of foodDiaryEntries){
    const stamp=localStamp(f.timestamp);if(stamp?.day!==day)continue;
    add("meal:"+String(f.id??f.timestamp),"health",f.description||"Meal",stamp.minute,list(f.habitTags).length?list(f.habitTags).length+" tracker tags":"","Food diary","Logged");
  }
  for(const h of healthLists){
    const counts=habits?.[h.id];if(!counts)continue;
    const tracked=list(h.categories).filter(c=>validNumber(counts[c.id])&&counts[c.id]>0);
    if(tracked.length)add("habit:"+h.id,"health",h.name||"Health tracker",null,tracked.map(c=>c.label+": "+counts[c.id]+"/"+(c.target||1)).join(" · "),"FriendshipTree tracker","Daily total");
  }
  const data=healthData||{};
  for(const w of list(data.workouts)){
    const stamp=localStamp(w.date);if(stamp?.day!==day)continue;
    const type=String(w.type||"Workout").replace(/_/g," ");
    const id=w.id??[w.date,type,w.duration].join("|");
    add("workout:"+id,"fitness",type,stamp.minute,[validNumber(w.duration)&&w.duration>0?w.duration+" min":"",validNumber(w.calories)&&w.calories>0?w.calories+" kcal":""].filter(Boolean).join(" · "),"Health Connect","Recorded");
  }
  const fetched=localStamp(data.lastFetched);
  // Today's cache is only valid on its own fetch day. Historical cache fills missing buckets with zero,
  // so never treat historical zero as an observed value.
  const metrics=[["steps","Steps","stepsHistory","steps"],["distanceKm","Distance","distanceHistory","km"],["activeCalories","Active energy","caloriesHistory","kcal"],["flights","Flights climbed","flightsHistory","floors"]];
  for(const [key,title,history,unit] of metrics){
    const current=fetched?.day===day?data[key]:null;
    const historic=list(data[history]).find(x=>x.date===day)?.value;
    const value=validNumber(current)?current:validNumber(historic)&&historic>0?historic:null;
    if(value!==null)add("metric:"+key,"health",title,null,value.toLocaleString("en-GB")+" "+unit,"Health Connect","Daily total");
  }
  const wake=localStamp(data.sleepWaketime);
  if(fetched?.day===day&&wake?.day===day&&validNumber(data.sleep)&&data.sleep>0){
    add("sleep:"+day,"health","Sleep",wake.minute,Math.floor(data.sleep/60)+"h "+data.sleep%60+"m · ending at "+weekTime(wake.minute),"Health Connect","Recorded");
  }
  return [...rows.values()].sort((a,b)=>(a.minute??1441)-(b.minute??1441)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
