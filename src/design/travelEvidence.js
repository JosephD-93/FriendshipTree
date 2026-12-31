// Only classify existing movement; activity/health evidence never creates a journey by itself.
const modes={walking:"Walking",running:"Running",cycling:"Cycling",car:"Car",vehicle:"Vehicle (type uncertain)"};
const intersection=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
const coverage=(a,b,intervals)=>{let total=0,cursor=a;for(const i of intervals.slice().sort((x,y)=>x.start-y.start)){const start=Math.max(a,cursor,i.start),end=Math.min(b,i.end);if(end>start){total+=end-start;cursor=end}}return total;};
// A dropout does not imply a change of vehicle. Evaluate both ends of
// the existing journey, without inventing a continuous connection.
export function carJourneySupport(a,b,intervals=[]){
 const car=intervals.filter(i=>i.mode==="car"&&Number.isFinite(i.start)&&Number.isFinite(i.end)&&i.end>i.start);
 const duration=b-a;if(!(duration>0))return {coverage:0,bookended:false};
 const recorded=coverage(a,b,car),window=Math.min(5*60000,duration*.25);
 const nearStart=car.filter(i=>intersection(a,a+window,i.start,i.end)>=Math.min(30000,window/2));
 const nearEnd=car.filter(i=>intersection(b-window,b,i.start,i.end)>=Math.min(30000,window/2));
 const bookended=duration>=4*60000&&nearStart.some(x=>nearEnd.some(y=>x!==y&&x.end<=y.start));
 return {coverage:Math.round(100*recorded/duration),recorded,bookended,eligible:recorded>=Math.max(60000,duration*.5)||bookended};
}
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
   if(["cycling","walking","running","vehicle"].includes(i.mode))candidates.push({mode:i.mode,evidence:i.source==="google-fit-takeout"?"Historical Google Fit activity":"Android activity recognition"});
  }
  const car=carJourneySupport(a,b,intervals),carCoverage=car.recorded||0;
  const alternate=intervals.some(i=>["walking","running","cycling"].includes(i.mode)&&intersection(a,b,i.start,i.end)>=Math.max(3*60000,duration*.25))||workouts.some(w=>/walking|running|cycling|biking|bicycle/i.test(w.type||"")&&!/indoor|stationary|treadmill/i.test(w.type||"")&&intersection(a,b,+new Date(w.date),+new Date(w.date)+Number(w.duration)*60000)>=Math.max(3*60000,duration*.25));
  const active=candidates.filter(c=>c.mode!=="vehicle");
  const unique=[...new Set(active.map(c=>c.mode))];
  const vehicle=candidates.some(c=>c.mode==="vehicle");
  if(j.source==="grab-receipt"||j.mode==="scooter"||j.mode==="train"||j.mode==="bus"||unique.length>1||unique.length&&(vehicle||car.eligible)||j.learned&&unique.length&&unique[0]!==j.mode)return j;
  if(unique.length===1){const match=active.find(c=>c.mode===unique[0]);return {...j,...match,name:modes[match.mode]};}
  if((vehicle||["vehicle","car","unknown"].includes(j.mode))&&(!j.learned||j.mode==="car")&&car.eligible&&!alternate)return {...j,mode:"car",name:"Car",evidence:car.bookended&&carCoverage<duration*.5?"Car Bluetooth at both ends; inferred continuity through disconnection":"Your car’s Bluetooth connection",carCoverage:car.coverage,carBookended:car.bookended};
  if(vehicle&&["unknown","walking","running","cycling"].includes(j.mode)&&!j.learned)return {...j,mode:"vehicle",name:modes.vehicle,evidence:candidates.find(c=>c.mode==="vehicle")?.evidence||"Activity recognition"};
  return j;
 });
}
