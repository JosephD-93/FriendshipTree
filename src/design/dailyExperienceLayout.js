// Read-only visual grouping: never change stored events, times or attendance.
export const EXPERIENCE_LAYOUT_KEY="ft_daily_experience_layout_v1";
export const FLIGHT_DENSITY_KEY="ft_daily_flight_density_v1";
export const flightDensity=value=>["necessary","important","all"].includes(value)?value:"important";
const overlap=(a,b)=>a.visualStart<b.visualEnd&&b.visualStart<a.visualEnd;
const contains=(a,b)=>a.visualStart<=b.visualStart&&a.visualEnd>=b.visualEnd;
const safe=c=>Number.isFinite(c.visualStart)&&Number.isFinite(c.visualEnd)&&c.visualEnd>c.visualStart;
const parentEligible=c=>c.event&&!c.event.schoolDay&&!c.event.taskId&&!c.event.scrapped&&c.event.plannerStatus!=="scrapped"&&!c.workout&&!c.reveal&&c.visualEnd-c.visualStart>=88;
const childEligible=c=>c.kind!=="main-sleep"&&c.kind!=="personal-calendar"&&!c.reveal;
const airport=s=>String(s||"").trim().toUpperCase();
export function planExperiences(cards,photos,photoY,{enabled=true,maxLayoverPx=Infinity,autoFlights=true}={}){
 const clean=cards.filter(safe),used=new Set(),parents=new Set(),photoKeys=new Set(),groups=[],positions={};
 if(!enabled)return {groups,parents,photoKeys,positions};
 const candidates=clean.filter(parentEligible).map(c=>({...c,parent:c}));
 // A connected sequence is visual only, never a new flight booking or inferred attendance.
 const flights=clean.filter(c=>autoFlights&&c.flight).sort((a,b)=>a.visualStart-b.visualStart);
 let chain=[];
 const finish=()=>{if(chain.length>1){const first=chain[0],last=chain.at(-1);candidates.push({id:"experience-flight:"+first.id,visualStart:first.visualStart,visualEnd:last.visualEnd,title:"Flights to "+last.flight.destination,flightGroup:true,children:chain});}chain=[]};
 for(const f of flights){const prev=chain.at(-1);if(prev&&(prev.continuesTo||f.continuesFrom||!airport(prev.flight.destination)||airport(prev.flight.destination)!==airport(f.flight.origin)||f.visualStart<prev.visualEnd||f.visualStart-prev.visualEnd>maxLayoverPx||f.flight.startMs-prev.flight.endMs>12*3600000))finish();chain.push(f)}finish();
 for(const group of candidates.sort((a,b)=>(b.visualEnd-b.visualStart)-(a.visualEnd-a.visualStart))){
  if(used.has(group.id)||groups.some(g=>overlap(g,group)))continue;
  const children=clean.filter(c=>c.id!==group.id&&overlap(group,c));
  // A partial overlap or private/sleep block keeps the original independent layout.
  if(children.some(c=>!contains(group,c)||!childEligible(c)||used.has(c.id)||(!group.flightGroup&&c.visualStart===group.visualStart&&c.visualEnd===group.visualEnd)))continue;
  if(group.flightGroup&&group.children.some(c=>!children.includes(c)))continue;
  const h=group.visualEnd-group.visualStart;
  if(h<88)continue;
  const inPhotos=photos.filter(p=>!photoKeys.has(p.key)&&Number.isFinite(photoY(p))&&photoY(p)>=group.visualStart&&photoY(p)<group.visualEnd);
  if(!children.length&&!inPhotos.length)continue;
  const lanes=[],mapped=children.slice().sort((a,b)=>a.visualStart-b.visualStart||a.visualEnd-b.visualEnd).map(c=>{let lane=lanes.findIndex(end=>end<=c.visualStart);if(lane<0)lane=lanes.length;lanes[lane]=c.visualEnd;return {c,lane}});
  // More than two concurrent children would make phone cards unreadable.
  if(lanes.length>2)continue;
  const split=children.length?36:0;
  for(const {c,lane} of mapped)positions[c.id]={left:split+lane*(100-split)/lanes.length,width:(100-split)/lanes.length};
  const slots=[];const header=children.length?58:46;
  for(const photo of inPhotos){
   const y=photoY(photo),size=Math.min(92,Math.max(48,Math.floor((h-header-8)/Math.min(3,inPhotos.length||1))));
   if(h<header+size+6)continue;
   // The left strip is reserved for title/people/photos. Prefer a full-width gap between children.
   const options=[{left:children.length?2:3,width:children.length?32:94,blocked:[]}];
   if(children.length&&!children.some(c=>c.kind==="watch-task"))options.unshift({left:38,width:59,blocked:children});
   let best=null;
   for(const col of options){const low=group.visualStart+header,high=group.visualEnd-size-4;if(high<low)continue;
    const candidatesY=[Math.max(low,Math.min(high,y-size/2)),low,...col.blocked.map(c=>c.visualEnd+3),...slots.map(s=>s.top+s.height+3)];
    for(const top of candidatesY){if(top<low||top>high||col.blocked.some(c=>top<c.visualEnd+2&&top+size>c.visualStart-2)||slots.some(s=>top<s.top+s.height+2&&top+size>s.top-2&&col.left<s.left+s.width&&col.left+col.width>s.left))continue;
     const score=Math.abs(top+size/2-y)+(col.width<40?12:0);if(!best||score<best.score)best={photo,top,height:size,left:col.left,width:col.width,score};}
   }
   if(best){slots.push(best);photoKeys.add(photo.key)}
  }
  if(!children.length&&!slots.length)continue;
  if(group.parent)parents.add(group.id);
  used.add(group.id);for(const c of children)used.add(c.id);
  groups.push({...group,children,slots});
 }
 return {groups,parents,photoKeys,positions};
}
