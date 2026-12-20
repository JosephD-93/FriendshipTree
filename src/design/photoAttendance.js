import {photoMinute} from "./calendarPhotoModel.js";
export const isTagPerson=p=>!!p?.id&&p.id!=="me"&&(p.type==="friend"||!p.type);
export function cleanFaceTags(value,ids){
 const byId=new Map();if(!Array.isArray(value))return [];
 for(const t of value.slice(0,500)){if(typeof t?.personId!=="string"||!/^[A-Za-z0-9_-]{1,200}$/.test(t.personId)||ids&&!ids.includes(t.personId)||!Number.isFinite(t.x)||!Number.isFinite(t.y)||t.x<0||t.x>1||t.y<0||t.y>1)continue;byId.set(t.personId,{personId:t.personId,x:Math.round(t.x*10000)/10000,y:Math.round(t.y*10000)/10000});}
 return [...byId.values()];
}
export function setFaceTag(tags,id,x,y){return cleanFaceTags([...tags.filter(t=>t.personId!==id),{personId:id,x,y}]);}
export function tagPeopleGroups(nodes=[],links=[]){
 const hubs=new Map(nodes.filter(p=>p.type==="hub").map(p=>[p.id,p])),out=new Map();
 for(const p of nodes.filter(isTagPerson)){const direct=links.filter(l=>l.source===p.id||l.target===p.id).map(l=>l.source===p.id?l.target:l.source).filter(id=>hubs.has(id));const id=hubs.has(p.primaryGroup)?p.primaryGroup:direct[0]||"ungrouped";if(!out.has(id))out.set(id,{id,label:hubs.get(id)?.label||"Other people",people:[]});out.get(id).people.push(p);}
 return [...out.values()].sort((a,b)=>a.id==="ungrouped"?1:b.id==="ungrouped"?-1:a.label.localeCompare(b.label));
}
// Read-only coordinates from saved Stack positions. Unsaved people occupy free cells.
export function photoStackCells(people,positions={}){
 const used=new Set(),result=[],waiting=[];
 for(const p of people){const matches=Object.entries(positions).filter(([k])=>k.endsWith(":"+p.id)&&!k.includes(":hlist:"));const pos=positions["social:"+p.id]||matches[0]?.[1];if(pos&&Number.isInteger(pos.row)&&pos.row>=0&&pos.row<1000&&Number.isInteger(pos.col)&&pos.col>=0&&pos.col<4&&!used.has(pos.row+":"+pos.col)){used.add(pos.row+":"+pos.col);result.push({person:p,row:pos.row,col:pos.col});}else waiting.push(p);}
 let i=0;for(const p of waiting){while(used.has(Math.floor(i/4)+":"+i%4))i++;result.push({person:p,row:Math.floor(i/4),col:i%4});used.add(Math.floor(i/4)+":"+i%4);i++;}
 return result.sort((a,b)=>a.row-b.row||a.col-b.col);
}
export function photoAttendanceCards(cards,photos,people){
 const known=new Set(people.filter(isTagPerson).map(p=>p.id)),updates=new Map(),observations=[];
 for(const photo of photos||[]){if(photo.sourceType==="watch-journal")continue;const minute=photoMinute(photo),ids=[...new Set(photo.taggedNodeIds||[])].filter(id=>known.has(id));if(!Number.isFinite(minute)||!ids.length)continue;
 const matching=cards.filter(c=>c.event&&!c.event.schoolDay&&!c.event.scrapped&&c.event.plannerStatus!=="scrapped"&&!c.event.taskId&&c.start<=minute&&minute<c.end);
 if(matching.length===1){const c=matching[0];updates.set(c.id,[...new Set([...(updates.get(c.id)||[]),...ids])]);}
 else observations.push({id:"photo-attendance:"+photo.key,start:minute,end:Math.min(1440,minute+1),event:{peopleIds:ids},photoAttendance:true});
 }
 return [...cards.map(c=>updates.has(c.id)?{...c,event:{...c.event,peopleIds:[...new Set([...(c.event.peopleIds||c.event.nodeIds||[]),...updates.get(c.id)])]},photoAttendance:true}:c),...observations];
}

// Read-only people and group projection of the saved Stack, preserving dimensions and cells.
export function photoStackSections(nodes=[],links=[],positions={}){
 const byId=new Map(nodes.map(n=>[n.id,n])),adj=new Map(),included=new Set(),sections=[];
 for(const l of links){if(!adj.has(l.source))adj.set(l.source,[]);if(!adj.has(l.target))adj.set(l.target,[]);adj.get(l.source).push(l.target);adj.get(l.target).push(l.source);}
 const dims=[["social","Relationships"],["health","Health"],["knowledge","Knowledge"],["creativity","Creativity & Play"],["growth","Growth"]];
 for(const [id,label] of dims){const found=new Set(),queue=[...adj.get("flower_"+id)||[]];for(let i=0;i<queue.length;i++){const key=queue[i],n=byId.get(key);if(found.has(key)||!n||n.type==="flower"||n.hidden)continue;found.add(key);queue.push(...adj.get(key)||[]);}
 const members=nodes.filter(n=>(isTagPerson(n)||n.type==="hub")&&(found.has(n.id)||positions[id+":"+n.id]));if(!members.some(isTagPerson))continue;
 const scoped=Object.fromEntries(members.flatMap(p=>positions[id+":"+p.id]?[["social:"+p.id,positions[id+":"+p.id]]]:[])),cells=photoStackCells(members,scoped);for(const n of members)if(isTagPerson(n))included.add(n.id);
 const ids=new Set(members.map(n=>n.id));sections.push({id,label,cells,links:links.filter(l=>ids.has(l.source)&&ids.has(l.target))});}
 const rest=nodes.filter(n=>isTagPerson(n)&&!included.has(n.id));if(rest.length)sections.push({id:"other",label:"Other people",cells:photoStackCells(rest),links:[]});return sections;
}
