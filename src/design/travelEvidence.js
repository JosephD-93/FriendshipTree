// Only classify existing movement; activity/health evidence never creates a journey by itself.
const modes={walking:"Walking",running:"Running",cycling:"Cycling",car:"Car",vehicle:"Vehicle (type uncertain)"};
const intersection=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
export function applyTravelEvidence(day,journeys,workouts=[],intervals=[]){
 return journeys.map(j=>{
  if(j.corrected)return j;
  const start=+new Date(day+"T00:00:00"),a=start+j.start*60000,b=start+j.end*60000,duration=b-a;
  if(!(duration>0))return j;
  const candidates=[];
  for(const w of workouts){
   const s=+new Date(w.date),e=s+Number(w.duration)*60000,type=String(w.type||"").toLowerCase();
   const mode=/cycling|biking|bicycle/.test(type)&&!/stationary|indoor/.test(type)?"cycling":/running/.test(type)&&!/treadmill|indoor/.test(type)?"running":/walking/.test(type)&&!/treadmill|indoor/.test(type)?"walking":null;
   if(mode&&Number.isFinite(s)&&intersection(a,b,s,e)>=duration*.65)candidates.push({mode,evidence:"Matching Health Connect workout"});
  }
  for(const i of intervals){
   if(intersection(a,b,i.start,i.end)<duration*.65)continue;
   if(["cycling","walking","running","vehicle"].includes(i.mode))candidates.push({mode:i.mode,evidence:"Android activity recognition"});
  }
  const active=candidates.filter(c=>c.mode!=="vehicle");
  const unique=[...new Set(active.map(c=>c.mode))];
  const vehicle=candidates.some(c=>c.mode==="vehicle");
  if(unique.length>1||unique.length&&vehicle||j.learned&&unique.length&&unique[0]!==j.mode||j.mode==="train")return j;
  if(unique.length===1){const match=active.find(c=>c.mode===unique[0]);return {...j,...match,name:modes[match.mode]};}
  if((vehicle||j.mode==="vehicle"||j.mode==="car")&&intervals.some(i=>i.mode==="car"&&intersection(a,b,i.start,i.end)>=duration*.65))return {...j,mode:"car",name:"Car",evidence:"Your car’s Bluetooth connection"};
  if(vehicle&&["unknown","walking","running","cycling"].includes(j.mode)&&!j.learned)return {...j,mode:"vehicle",name:modes.vehicle,evidence:"Android activity recognition"};
  return j;
 });
}
