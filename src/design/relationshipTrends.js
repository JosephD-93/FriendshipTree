import {CHECKIN_AREAS,checkinsForPerson} from "./relationshipCheckins.js";
// A comparison of two observations, not a score of a person or relationship.
const order={low:0,mixed:1,high:2};
export function relationshipChanges(rows,personId){
 const history=checkinsForPerson(rows,personId);
 return CHECKIN_AREAS.map(([area,label])=>{
  const observed=history.filter(row=>Object.hasOwn(order,row.answers?.[area])&&Number.isFinite(Date.parse(row.createdAt)));
  if(!observed.length)return {area,label,state:"unrecorded",latest:null,previous:null};
  const latest=observed[0],previous=observed[1]||null;
  const state=!previous?"first":order[latest.answers[area]]>order[previous.answers[area]]?"more-positive":order[latest.answers[area]]<order[previous.answers[area]]?"less-positive":"unchanged";
  return {area,label,state,latest:{answer:latest.answers[area],date:latest.createdAt},previous:previous?{answer:previous.answers[area],date:previous.createdAt}:null};
 });
}
export function relationshipTimeline(rows,personId,limit=12){
 return checkinsForPerson(rows,personId).filter(row=>Number.isFinite(Date.parse(row.createdAt))).slice(0,Math.max(0,limit)).reverse().map(row=>({id:row.id,date:row.createdAt,answers:row.answers,note:row.note||""}));
}
