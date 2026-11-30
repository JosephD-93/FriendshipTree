export function eventPeople(nodes){
  return (nodes||[]).filter(n=>n?.id&&n.id!=="me"&&(!n.type||n.type==="friend")&&typeof n.label==="string"&&n.label.trim()).sort((a,b)=>a.label.localeCompare(b.label,"en-GB",{sensitivity:"base"})||a.id.localeCompare(b.id));
}
export function eventError(draft){
  if(!draft.title?.trim())return "Enter an event title.";
  const time=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  if(!time(draft.startTime)||!time(draft.endTime))return "Choose a start and end time.";
  if(draft.endTime<=draft.startTime)return "End time must be after start time.";
  return "";
}
export function eventColourChoices(palette,existing){
  return [...new Set([...(palette?[palette.routine,palette.work,palette.social,palette.health]:[]),...existing])];
}

export function eventGroupIndex(nodes,links,resolveHubColor){
  const people=eventPeople(nodes);
  const personIds=new Set(people.map(p=>p.id));
  const groups=new Map((nodes||[]).filter(n=>n?.type==="hub"&&!n.hidden&&!n.id?.startsWith("hidden_hub_")&&n.label?.trim()).map(n=>[n.id,{id:n.id,label:n.label,img:n.img,color:resolveHubColor(n.id),members:new Set()}]));
  const memberships=new Map(people.map(p=>[p.id,[]]));
  // Match the Map's group membership: direct links to visible group hubs.
  for(const link of links||[]){
    const a=groups.get(link.source),b=groups.get(link.target);
    if(a&&personIds.has(link.target))a.members.add(link.target);
    if(b&&personIds.has(link.source))b.members.add(link.source);
  }
  const ordered=[...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,"en-GB",{sensitivity:"base"})||a.id.localeCompare(b.id));
  for(const group of ordered)for(const id of group.members)memberships.get(id).push(group);
  return {groups:ordered,memberships};
}
export function eventGroupSections(people,index){
  const sections=index.groups.map(group=>({...group,people:people.filter(p=>group.members.has(p.id))})).filter(g=>g.people.length);
  const ungrouped=people.filter(p=>!index.memberships.get(p.id)?.length);
  if(ungrouped.length)sections.push({id:"ungrouped",label:"No group",color:null,people:ungrouped});
  return sections;
}
export function groupRing(colors,fallback){
  const unique=[...new Set(colors.filter(c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)))];
  if(!unique.length)return fallback;
  if(unique.length===1)return unique[0];
  return "conic-gradient("+unique.map((c,i)=>c+" "+(i*100/unique.length)+"% "+((i+1)*100/unique.length)+"%").join(", ")+")";
}
