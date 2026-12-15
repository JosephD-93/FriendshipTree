// Context, not causation: imported message observations are local and incomplete.
// Count days with at least one observation, rather than raw messages or points.
export function contactContext(groups,personId,checkins,{windowDays=30}={}){
 const observations=(Array.isArray(groups)?groups:[]).filter(g=>String(g.personId)===String(personId)).flatMap(g=>(Array.isArray(g.rows)?g.rows:[]).map(r=>r.ts)).filter(ts=>Number.isFinite(ts)&&ts>0);
 const valid=(Array.isArray(checkins)?checkins:[]).filter(r=>String(r.personId)===String(personId)&&Number.isFinite(Date.parse(r.createdAt))).sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
 return valid.map(checkin=>{
  const end=Date.parse(checkin.createdAt),start=end-windowDays*86400000;
  const days=new Set(observations.filter(ts=>ts>=start&&ts<end).map(ts=>new Date(ts).toISOString().slice(0,10)));
  return {id:checkin.id,date:checkin.createdAt,daysWithMessages:days.size,windowDays,hasImportedHistory:observations.length>0};
 });
}
export function contactComparison(context){
 if(context.length<2)return null;
 const [previous,current]=context.slice(-2);
 if(!previous.hasImportedHistory||!current.hasImportedHistory)return null;
 return {previous:previous.daysWithMessages,current:current.daysWithMessages,windowDays:current.windowDays};
}
