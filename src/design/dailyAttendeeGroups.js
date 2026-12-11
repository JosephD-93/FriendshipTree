// Group overlapping or visually adjacent activity intervals so faces never
// collide in the shared, fixed-width timetable lane. Retain attendee order.
export function dailyAttendeeGroups(cards,people,cut=0,scale=1){
 const known=new Set(people.map(p=>p.id)), groups=[];
 const rows=cards.filter(c=>c.event&&c.end>cut).map(c=>({id:c.id,start:Math.max(cut,c.start),end:c.end,ids:[...new Set(c.event.peopleIds||c.event.nodeIds||[])].filter(id=>known.has(id))})).filter(c=>c.ids.length).sort((a,b)=>a.start-b.start||a.end-b.end);
 for(const row of rows){
  const previous=groups.at(-1);
  if(previous&&row.start<Math.max(previous.end,previous.start+14/Math.max(scale,.01))){
   previous.end=Math.max(previous.end,row.end);previous.ids=[...new Set([...previous.ids,...row.ids])];
  }else groups.push({...row});
 }
 return groups;
}
