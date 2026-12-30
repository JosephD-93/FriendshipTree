import {planPhotoStacks} from "./dailyAdaptiveLayout.js";
// Read-only visual grouping: never change stored events, times or attendance.
export const EXPERIENCE_LAYOUT_KEY="ft_daily_experience_layout_v1";
export const FLIGHT_DENSITY_KEY="ft_daily_flight_density_v1";
export const flightDensity=value=>["necessary","important","all"].includes(value)?value:"important";
const overlap=(a,b)=>a.visualStart<b.visualEnd&&b.visualStart<a.visualEnd;
const contains=(a,b)=>a.visualStart<=b.visualStart&&a.visualEnd>=b.visualEnd;
const safe=c=>Number.isFinite(c.visualStart)&&Number.isFinite(c.visualEnd)&&c.visualEnd>c.visualStart;
const parentEligible=c=>(c.itinerary?.type==="activity"||c.event&&!c.event.schoolDay&&!c.event.private&&!c.event.scrapped&&c.event.plannerStatus!=="scrapped")&&!c.workout&&!c.reveal&&c.visualEnd-c.visualStart>=88;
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
  if((group.parent?.event?.taskId||group.parent?.itinerary)&&!inPhotos.length)continue;
  const lanes=[],mapped=children.slice().sort((a,b)=>a.visualStart-b.visualStart||a.visualEnd-b.visualEnd).map(c=>{let lane=lanes.findIndex(end=>end<=c.visualStart);if(lane<0)lane=lanes.length;lanes[lane]=c.visualEnd;return {c,lane}});
  // More than two concurrent children would make phone cards unreadable.
  if(lanes.length>2)continue;
  const split=children.length?36:0;
  for(const {c,lane} of mapped)positions[c.id]={left:split+lane*(100-split)/lanes.length,width:(100-split)/lanes.length};
  const slots=[];const header=group.attendeesExpanded?86:58,footer=20;
  const photoSize=Math.min(92,Math.max(48,Math.floor((h-header-footer-8)/Math.min(3,inPhotos.length||1))));
  for(const stack of planPhotoStacks(inPhotos,photoY,{size:photoSize,minTop:group.visualStart+header,maxBottom:group.visualEnd-footer})){
   const {photo,photos:members}=stack,y=photoY(photo),size=stack.height;
   if(h<header+size+footer+2)continue;
   // The left strip is reserved for title/people/photos. Prefer a full-width gap between children.
   const options=[{left:children.length?2:3,width:children.length?32:94,blocked:[]}];
   if(children.length)options.unshift({left:2,width:94,blocked:children});
   let best=null;
   for(const col of options){const low=group.visualStart+header,high=group.visualEnd-size-footer;if(high<low)continue;
    const candidatesY=[Math.max(low,Math.min(high,y-size/2)),low,...col.blocked.map(c=>c.visualEnd+3),...slots.map(s=>s.top+s.height+3)];
    for(const top of candidatesY){if(top<low||top>high||col.blocked.some(c=>top<c.visualEnd+2&&top+size>c.visualStart-2)||slots.some(s=>top<s.top+s.height+2&&top+size>s.top-2&&col.left<s.left+s.width&&col.left+col.width>s.left))continue;
     const score=Math.abs(top+size/2-y)+(col.width<40?12:0)+(members.length>1?(100-col.width)*.16:0);if(!best||score<best.score)best={photo,top,height:size,left:col.left,width:col.width,score};}
   }
   if(best){slots.push({...best,photos:members});for(const member of members)photoKeys.add(member.key)}
  }
  if(!children.length&&!slots.length)continue;
  if(group.parent)parents.add(group.id);
  used.add(group.id);for(const c of children)used.add(c.id);
  groups.push({...group,children,slots});
 }
 return {groups,parents,photoKeys,positions};
}

// Daily layout is a projection only: never mutate saved times, photos or bookings.
// One device-specific scale for every date; never derive it from event density.
export function dailyHourPixels(scale={}){const font=Number.isFinite(scale?.fontFactor)?Math.max(.9,Math.min(1.25,scale.fontFactor)):1;const density=Number.isFinite(scale?.densityFactor)?Math.max(.8,Math.min(1.25,scale.densityFactor)):1;return Math.round(60*font+16*(density-1));}
export function transportMode(c){
 if(c.flight)return "plane";
 if(c.itinerary?.type==="train")return "train";
 if(!c.event||c.workout||c.event.schoolDay||c.reveal)return null;
 const explicit=String(c.event.travelMode||c.event.transportMode||"").toLowerCase();
 if(["train","rail"].includes(explicit))return "train";
 if(["car","bus","plane","flight","ferry"].includes(explicit))return explicit==="flight"?"plane":explicit;
 const title=String(c.title||"").trim();
 if(/^(?:train|rail journey|train journey)\s+(?:to|from|journey|ride|service)\b/i.test(title))return "train";
 if(/^(?:bus|coach|car|taxi|ferry)\s+(?:to|from|journey|ride)\b/i.test(title))return /^(bus|coach)/i.test(title)?"bus":/^ferry/i.test(title)?"ferry":"car";
 return null;
}
export function placeDailyLanes(cards){
 const groups=[];
 for(const c of cards.filter(safe).slice().sort((a,b)=>a.visualStart-b.visualStart||a.visualEnd-b.visualEnd||String(a.id).localeCompare(String(b.id)))){
  let g=groups.at(-1);if(!g||c.visualStart>=g.end){g={end:c.visualEnd,cards:[]};groups.push(g)}
  g.end=Math.max(g.end,c.visualEnd);g.cards.push(c);
 }
 return groups.flatMap(g=>{const ends=[];const items=g.cards.map(c=>{let lane=ends.findIndex(x=>x<=c.visualStart);if(lane<0)lane=ends.length;ends[lane]=c.visualEnd;return {...c,lane}});return items.map(c=>({...c,lanes:ends.length}));});
}
export function planJourneyLayers(cards,{enabled=true,photos=[],photoY=()=>NaN}={}){
 const clean=cards.filter(safe),parents=new Set(),children=new Set(),positions={},groups=[],photoKeys=new Set();
 if(enabled)for(const parent of clean.filter(transportMode).sort((a,b)=>a.visualStart-b.visualStart||b.visualEnd-a.visualEnd)){
  const inside=clean.filter(c=>c.id!==parent.id&&overlap(c,parent));
  if(inside.some(c=>!contains(parent,c)||transportMode(c)||c.reveal||c.event?.schoolDay||parents.has(c.id)||children.has(c.id)||c.kind==="personal-calendar"))continue;
  const h=parent.visualEnd-parent.visualStart;if(h<28)continue;
  const lanes=placeDailyLanes(inside),count=lanes.length?Math.max(...lanes.map(c=>c.lanes)):0;
  if(count>2)continue;
  const occupied=inside.slice().sort((a,b)=>a.visualStart-b.visualStart);
  let cursor=parent.visualStart,best={start:cursor,end:cursor};
  for(const c of occupied){if(c.visualStart-cursor>best.end-best.start)best={start:cursor,end:c.visualStart};cursor=Math.max(cursor,c.visualEnd);}
  if(parent.visualEnd-cursor>best.end-best.start)best={start:cursor,end:parent.visualEnd};
  const availablePhotos=photos.filter(p=>!photoKeys.has(p.key)&&Number.isFinite(photoY(p))&&photoY(p)>=parent.visualStart&&photoY(p)<parent.visualEnd);
  if(!inside.length&&!availablePhotos.length)continue;
  const slots=[];const headerHeight=parent.attendeesExpanded?84:parent.attendeeCount?32:18;
  // Reserve a left strip for the actual photograph; the journey remains behind both strips.
  if(availablePhotos.length&&h>=Math.max(44,headerHeight+12)){const size=Math.min(76,h-headerHeight-6);for(const stack of planPhotoStacks(availablePhotos,photoY,{size,minTop:parent.visualStart+headerHeight,maxBottom:parent.visualEnd-3})){const childOverlap=inside.some(c=>stack.top<c.visualEnd&&stack.top+stack.height>c.visualStart);slots.push({...stack,left:2,width:childOverlap?32:stack.photos.length>1?94:Math.min(94,Math.max(42,size)),});for(const photo of stack.photos)photoKeys.add(photo.key);}}
  if(!inside.length&&!slots.length)continue;
  // Anchor every heading to the start; reserve a left strip if a child covers it.
  const startGap=inside.length?Math.min(...inside.map(c=>c.visualStart))-parent.visualStart:h;
  const free=!slots.length&&startGap>=headerHeight+4,split=inside.length&&!free?36:0;
  const fullHeader=!inside.length||startGap>=headerHeight+4;
  const header={left:0,width:fullHeader?100:36,top:0,height:Math.min(h,headerHeight),compact:!parent.attendeesExpanded};
  parents.add(parent.id);
  for(const c of lanes){children.add(c.id);positions[c.id]={left:split+c.lane*(100-split)/c.lanes,width:(100-split)/c.lanes};}
  groups.push({parent,header,children:lanes,slots,mode:transportMode(parent)});
 }
 return {groups,parents,children,positions,photoKeys,placed:[...placeDailyLanes(clean.filter(c=>!parents.has(c.id)&&!children.has(c.id))),...groups.flatMap(g=>[...g.children,{...g.parent,lane:0,lanes:1}])]};
}
export function photoIntersectsCards(photos,cards,photoY,size=104){
 return photos.some(photo=>{const y=photoY(photo);return Number.isFinite(y)&&cards.some(c=>safe(c)&&Math.max(0,y-size/2)<c.visualEnd&&y+size/2>c.visualStart);});
}

 // Unrelated overlaps cannot disable the scrapbook for the entire day. Place
 // residual photos inside a suitable existing lane, or in genuine empty space.
 // Only photos without a safe slot use the separate rail.
 export function planResidualPhotoSlots(cards,photos,photoY,{height=Infinity,positions={},parents=new Set(),occupied=[],enabled=true}={}){
  const slots=[],photoKeys=new Set();if(!enabled)return {slots,photoKeys};
  const rects=cards.filter(safe).map(c=>{const q=positions[c.id];return {...c,left:parents.has(c.id)?0:q?.left??(c.lane||0)/Math.max(1,c.lanes||1)*100,width:parents.has(c.id)?100:q?.width??100/Math.max(1,c.lanes||1)}});
  const hits=(a,b)=>a.top<b.top+b.height+3&&a.top+a.height+3>b.top&&a.left<b.left+b.width&&a.left+a.width>b.left;
  const allBlocked=rects.map(c=>({id:c.id,top:c.visualStart,height:c.visualEnd-c.visualStart,left:c.left,width:c.width}));
  for(const stack of planPhotoStacks(photos,photoY,{size:88,maxBottom:height})){
   const y=photoY(stack.photo),targets=rects.filter(c=>!parents.has(c.id)&&parentEligible(c)&&c.kind!=="personal-calendar"&&y>=c.visualStart&&y<c.visualEnd&&c.width>=26).sort((a,b)=>b.width-a.width||a.visualStart-b.visualStart);
   let best=null;
   const consider=(target,left,width,low,high,size)=>{
    if(size<40||high<low||width<25)return;
    const blocks=[...allBlocked.filter(b=>b.id!==target?.id),...occupied,...slots];
    const top0=Math.max(low,Math.min(high,y-size/2));
    const options=[top0,...blocks.flatMap(b=>[b.top-size-4,b.top+b.height+4])];
    for(const top of options){if(top<low||top>high||Math.abs(top+size/2-y)>size*.9)continue;const s={...stack,top,height:size,left,width};if(blocks.some(b=>hits(s,b)))continue;const score=Math.abs(top+size/2-y)+(target?0:24)+(100-width)*.04;if(!best||score<best.score)best={...s,score};}
   };
   for(const c of targets){const low=c.visualStart+(c.attendeesExpanded?86:46),end=c.visualEnd-20,size=Math.min(stack.height,end-low);consider(c,c.left+2,Math.max(0,c.width-4),low,end-size,size);}
   consider(null,2,94,0,height-stack.height,stack.height);
   if(best){slots.push(best);for(const photo of best.photos)photoKeys.add(photo.key);}
  }
  return {slots,photoKeys};
 }
