// Horizontal allocation only. The timeline's appearance-based pixels/minute are independent.
export function allocateDailyColumns(width,{travel=false,weather=false,photos=false,food=0,symptoms=0,people=false,location=false,evidence=false,photoLeft=false,annotations=false}={}){
 const w=Number.isFinite(width)&&width>0?Math.floor(width):360;
 const specs=[
  ["clock",travel?66:50,travel?56:42],
  ...(weather?[["weather",29,23]]:[]),
  ...(photos?[["photo",w>=760?Math.min(160,Math.round(w*.20)):Math.min(100,Math.round(w*.23)),46]]:[]),
  ...(annotations?[["notes",w>=760?42:32,28]]:[]),
  ...(food?[["food",Math.min(3,Math.max(1,food))*26+2,28]]:[]),
  ...(symptoms?[["symptom",Math.min(76,Math.max(38,symptoms*23+2)),30]]:[]),
  ...(people?[["people",30,24]]:[]),
  ...(location?[["location",w>=760?36:32,28]]:[]),
  ...(evidence?[["evidence",22,22]]:[])
 ];
 const sizes=Object.fromEntries(specs.map(([id,pref])=>[id,pref]));
 const minActivity=w>=760?220:Math.max(116,Math.round(w*.36));
 let deficit=Math.max(0,minActivity+Object.values(sizes).reduce((a,b)=>a+b,0)-w);
 for(const id of ["food","photo","symptom","people","notes","weather","location","clock"]){
  const spec=specs.find(s=>s[0]===id);if(!spec||!deficit)continue;
  const shrink=Math.min(deficit,sizes[id]-spec[2]);sizes[id]-=shrink;deficit-=shrink;
 }
 const foodCapacity=food?Math.max(1,Math.min(3,Math.floor((sizes.food-2)/26))):0;
 const columns=[sizes.clock,sizes.weather,photoLeft?sizes.photo:0,"minmax("+minActivity+"px,1fr)",!photoLeft?sizes.photo:0,sizes.food,sizes.symptom,sizes.people,sizes.notes,sizes.location,sizes.evidence].filter(Boolean).map(v=>typeof v==="number"?v+"px":v).join(" ");
 return {sizes,columns,foodCapacity,minActivity,overflow:deficit>0};
}

// Group images whose rendered rectangles would collide. Only their presentation
// is clustered; every capture time and photo record remains available.
export function planPhotoStacks(photos,photoY,{size=64,minTop=0,maxBottom=Infinity,gap=4}={}){
 const h=Math.max(0,Math.min(size,maxBottom-minTop));
 if(h<=0)return [];
 const ordered=photos.map(photo=>({photo,y:photoY(photo)})).filter(x=>Number.isFinite(x.y)).sort((a,b)=>a.y-b.y||String(a.photo.key).localeCompare(String(b.photo.key)));
 const groups=[];
 for(const {photo,y} of ordered){
  const top=Math.max(minTop,Math.min(maxBottom-h,y-h/2)),last=groups.at(-1);
  if(last&&top<last.top+last.height+gap){last.photos.push(photo);continue;}
  groups.push({photo,photos:[photo],top,height:h});
 }
 return groups;
}

// A scrapbook margin groups nearby annotations by their actual projected time.
// The original start/end and type remain on each entry, including long symptoms.
export function scrapbookAnnotationGroups(entries,at,cut,height,size=26){
 const visible=entries.filter(e=>Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>=cut).map(e=>({...e,y:Math.max(0,Math.min(Math.max(0,height-size),at(Math.max(cut,e.start))-size/2))})).filter(e=>Number.isFinite(e.y)).sort((a,b)=>a.y-b.y||String(a.id).localeCompare(String(b.id)));
 const groups=[];
 for(const entry of visible){const last=groups.at(-1);if(last&&entry.y<last.top+size+3){last.items.push(entry);}else groups.push({id:entry.id,top:entry.y,items:[entry]});}
 return groups;
}
