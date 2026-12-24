// Export only the data actually presented to the reconstruction/grouping stage.
// Deliberate allowlists exclude photo bytes, GPS points, messages, and nested payloads.
export function reconstructionSnapshot({day,model,records=[],deferred=[],appVersion="unknown",capturedAt=new Date().toISOString()}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!model||!Array.isArray(model.entries)||!Array.isArray(model.groups)||!Array.isArray(model.queue))throw Error("No reconstruction available for this day.");
 const ids=new Map(),id=(value,kind="row")=>{
  if(value==null||value==="")return undefined;
  const key=kind+":"+String(value);if(!ids.has(key))ids.set(key,kind+"-"+(ids.size+1));return ids.get(key);
 };
 const text=v=>typeof v==="string"?v:undefined;
 const bool=v=>typeof v==="boolean"?v:undefined;
 const row=r=>({id:id(r.id),recordId:id(r.recordId,"record"),placeId:id(r.placeId,"place"),socialId:id(r.socialId,"social"),targetId:id(r.targetId,"target"),kind:text(r.kind),start:r.start,end:r.end,title:text(r.title),state:text(r.state),detail:text(r.detail),relationship:text(r.relationship),captureVerified:bool(r.captureVerified)});
 const relevant=new Set(model.entries.map(r=>r.recordId).filter(x=>x!=null));
 const diagnostics=records.filter(r=>relevant.has(r.id)).map(r=>({id:id(r.id,"record"),placeId:id(r.placeId,"place"),start:r.start,end:r.end,journey:bool(r.journey),status:text(r.status),mode:text(r.mode),corrected:bool(r.corrected),manualEdit:bool(r.manualEdit),ambiguous:bool(r.ambiguous),reviewOnly:bool(r.reviewOnly),bestEstimate:bool(r.bestEstimate),finished:bool(r.finished),source:text(r.source)}));
 const entries=model.entries.map(row);
 const groups=model.groups.map(g=>({id:id(g.id),primary:row(g.primary),evidence:g.evidence.map(row)}));
 const queue=model.queue.map(r=>({...row(r),deferred:deferred.includes(r.id)}));
 const byKind={};for(const r of entries)byKind[r.kind]=(byKind[r.kind]||0)+1;
 return {format:"friendshiptree-reconstruction-snapshot",schemaVersion:1,day,capturedAt,appVersion,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,minuteLimit:model.limit,coverage:{covered:model.covered,uncovered:model.uncovered},counts:{entries:entries.length,groups:groups.length,review:queue.filter(r=>!r.deferred).length,deferred:queue.filter(r=>r.deferred).length,byKind},entries,baseline:{groups,queue},recordDiagnostics:diagnostics};
}
