// Visual-only local magnification. Map every timeline rail through the same
// monotonic function so no recorded timestamp or duration is changed.
export function localTimeStretch(start,end,minHeight=0){
 const valid=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
 const extra=valid?Math.max(0,minHeight-(end-start)):0,ratio=extra?1+extra/(end-start):1;
 const map=y=>!extra||y<=start?y:y>=end?y+extra:start+(y-start)*ratio;
 const inverse=y=>!extra||y<=start?y:y>=end+extra?y-extra:start+(y-start)/ratio;
 return {map,inverse,extra,start,end};
}
export function withLocalTimeStretch(projection,range){
 const stretch=localTimeStretch(range?.start,range?.end,range?.minHeight);
 const at=m=>stretch.map(projection.at(m));
 return {...projection,at,span:(a,b)=>Math.max(0,at(b)-at(a)),inverse:y=>projection.inverse(stretch.inverse(y)),height:stretch.map(projection.height),stretch};
}
export function eventAttendeeIds(event,people=[]){
 const known=new Set(people.filter(p=>p?.id&&p.id!=="me"&&(p.type==="friend"||!p.type)).map(p=>p.id));
 return [...new Set(event?.peopleIds||event?.nodeIds||[])].filter(id=>known.has(id));
}
