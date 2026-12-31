import React from "react";
import {createRoot} from "react-dom/client";
import DailyActivityGrid from "../../src/design/DailyActivityGrid.jsx";
import {resolveDesignPalette,designVariables} from "../../src/design/appearance.js";
import "../../src/index.css";

const params=new URLSearchParams(location.search);
const scenario=params.get("scenario")||"crowded",day="2026-11-17";
const text=Number(params.get("text")||100),density=params.get("density")||"balanced";
const palette=resolveDesignPalette({selected:"botanical"},params.get("theme")!=="light",{text,density,rounding:10});
const noop=()=>{};
function image(colour){
 const canvas=document.createElement("canvas");canvas.width=180;canvas.height=120;
 const ctx=canvas.getContext("2d");ctx.fillStyle=colour;ctx.fillRect(0,0,180,120);
 ctx.fillStyle="#eac68a";ctx.beginPath();ctx.arc(135,30,15,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#496959";ctx.beginPath();ctx.moveTo(0,105);ctx.lineTo(55,35);ctx.lineTo(100,86);ctx.lineTo(150,48);ctx.lineTo(180,100);ctx.lineTo(180,120);ctx.lineTo(0,120);ctx.fill();return canvas.toDataURL("image/png");
}
const people=[{id:"friend-a",type:"friend",label:"Alex"},{id:"friend-b",type:"friend",label:"Sam"},{id:"friend-c",type:"friend",label:"Robin"}];
const event=(id,title,startTime,endTime,extra={})=>({id,title,date:day,startTime,endTime,peopleIds:[],notes:"",color:palette.accent,...extra});
const crowded=scenario==="crowded",journey=scenario==="journey"||crowded;
const events=[
 event("breakfast","Breakfast","08:00","08:30"),
 event("walk","Exploring the city and visiting the market","09:00","11:00",{peopleIds:["friend-a"],color:"#397859"}),
 event("coffee","Coffee break","11:10","11:25",{peopleIds:people.map(p=>p.id)}),
 ...(journey?[event("train","Train to Manchester","13:00","14:00",{peopleIds:people.map(p=>p.id)})]:[]),
 ...(crowded?[event("call","Call a friend","15:00","16:00",{color:"#805b88"}),event("read","Read a book","15:15","15:45",{color:"#4d789b"}),event("evening","Overnight journey","22:00","02:00",{endDate:"2026-11-18"})]:[]),
 event("dinner","Dinner","18:00","19:00")
];
const photos=journey?[
 ...["13:22","13:25","13:28"].map((time,i)=>({key:"train-photo-"+i,captureDate:day+"T"+time+":00",dataUrl:image(["#789ab0","#bb9873","#94b9af"][i]),taggedNodeIds:["friend-a"]})),
 ...(crowded?["15:20","15:22","15:25","20:30"].map((time,i)=>({key:"rail-photo-"+i,captureDate:day+"T"+time+":00",dataUrl:image("#819eac")})):[])
]:[];
const foodDiaryEntries=crowded?Array.from({length:4},(_,i)=>({id:"food-"+i,date:day,time:"13:2"+i,description:"Fixture drink "+(i+1),entryType:"drink",iconId:"beverages"})):[];
const healthData={sleepSegments:[{start:"2026-11-16T22:30:00Z",end:day+"T06:30:00Z",state:"asleep"}],workouts:[]};
async function seed(){
 localStorage.setItem("ft_daily_location_overlay_v1",journey?"on":"off");
 localStorage.setItem("ft_daily_experience_layout_v1","true");
 // Synthetic journal only; this test origin is isolated from the user's app.
 if(journey)await new Promise((resolve,reject)=>{const req=indexedDB.open("ft_watch_journal_v1",1);req.onupgradeneeded=()=>req.result.createObjectStore("titles",{keyPath:"id"});req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction("titles","readwrite");tx.objectStore("titles").put({id:"fixture-film",title:"A film on the train",kind:"film",poster:image("#88765b"),year:"2026",director:"",sessions:[{id:"fixture-session",day,start:"13:10",minutes:50,episode:""}]});tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}});
}
await seed();
const root=document.getElementById("root");Object.assign(root.style,{overflow:"auto",background:palette.background,color:palette.text,fontFamily:"Arial, sans-serif",...{padding:"0"}});
for(const [key,value] of Object.entries(designVariables(palette)))root.style.setProperty(key,value);
createRoot(root).render(<DailyActivityGrid day={day} palette={palette} now={{date:"2026-11-18",minute:720}} events={events} locationEvents={events} setLocationEvents={noop} setLocationTasks={noop} healthData={healthData} healthLoading={false} onRefreshHealth={noop} onCreate={noop} onChange={noop} onShortTitle={noop} onOpenHealth={noop} onDateStep={noop} onToday={noop} people={people} person={{id:"me"}} journalNotes={{}} calendarPhotos={photos} attendancePhotos={photos} photoSettings={{placement:journey?"overlap":"beside",overlap:35,angle:0}} foodDiaryEntries={foodDiaryEntries} onDeleteFoodDiaryEntry={noop} onTagPhoto={noop} onPerson={id=>{window.__ftFixtureOpenedPerson=id}}/>);
