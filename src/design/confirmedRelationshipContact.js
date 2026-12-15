// Only dated, explicitly linked activity records are counted. Never infer attendance
// from a location, notification, a plan that has not occurred, or friendship points.
export function confirmedContactDays({personId,interactionLog=[],events=[],checkins=[],windowDays=30}={}){
 const id=String(personId);
 const dates=[];
 for(const entry of interactionLog){
  if(!entry||entry.confirmed===false||entry.dismissed||entry.cancelled)continue;
  const value=entry.timestamp??entry.ts??entry.createdAt??entry.dateTime??entry.date;
  const date=typeof value==="number"?value:Date.parse(value);
  if(Number.isFinite(date)&&date>0)dates.push({at:date,kind:"logged"});
 }
 for(const event of events){
  if(!event||event.cancelled||event.scrapped||event.status==="cancelled"||!(event.personId===id||event.nodeId===id||event.peopleIds?.includes(id)))continue;
  // Only explicitly completed activities; past calendar plans are not proof.
  if(event.completed!==true&&event.confirmed!==true)continue;
  const value=event.start?.dateTime??event.start?.date??(event.date&&event.startTime?event.date+"T"+event.startTime:event.date);
  const date=typeof value==="number"?value:Date.parse(value);
  if(Number.isFinite(date)&&date>0)dates.push({at:date,kind:"activity"});
 }
 return (Array.isArray(checkins)?checkins:[]).filter(row=>String(row.personId)===id&&Number.isFinite(Date.parse(row.createdAt))).sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)).map(row=>{
  const end=Date.parse(row.createdAt),start=end-windowDays*86400000;
  const byKind=kind=>new Set(dates.filter(d=>d.kind===kind&&d.at>=start&&d.at<end).map(d=>new Date(d.at).toISOString().slice(0,10))).size;
  return {id:row.id,date:row.createdAt,loggedDays:byKind("logged"),activityDays:byKind("activity"),windowDays};
 });
}
