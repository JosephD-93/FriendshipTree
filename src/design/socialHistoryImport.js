export function parseSocialHistory(text,platform){
 const rows=[];
 if(platform==="WhatsApp"){
  for(const line of text.split(/\r?\n/)){
   const m=line.match(/^\u200e?\[?(\d{1,2})[/.](\d{1,2})[/.](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\]?\s*(?:-\s*)?([^:]+):\s/);
   if(!m)continue;
   const [,d,mo,y,h,min,sec,name]=m;
   const year=Number(y)+(y.length===2?2000:0),dt=new Date(year,Number(mo)-1,Number(d),Number(h),Number(min),Number(sec||0));
   if(dt.getDate()!==Number(d)||dt.getMonth()!==Number(mo)-1||Number(h)>23||Number(min)>59)continue;
   rows.push({sender:name.trim(),ts:dt.getTime(),platform});
  }
 }else{
  const data=JSON.parse(text);
  if(!Array.isArray(data.messages)||!Array.isArray(data.participants))throw Error("Select a Meta message JSON file.");
  if(data.participants.length!==2)throw Error("Only two-person conversations are supported.");
  for(const m of data.messages)if(typeof m.sender_name==="string"&&Number.isFinite(m.timestamp_ms)&&m.timestamp_ms>0)rows.push({sender:m.sender_name,ts:m.timestamp_ms,platform});
 }
 if(!rows.length)throw Error("No supported message timestamps found.");
 return rows.sort((a,b)=>a.ts-b.ts);
}
export function summarizeSocialHistory(rows,self){
 const sessions=[];
 for(const r of rows){
  const last=sessions[sessions.length-1];
  if(last&&r.ts-last.end<=30*60000){last.end=r.ts;last[r.sender===self?"outgoing":"incoming"]++;}
  else sessions.push({start:r.ts,end:r.ts,incoming:r.sender===self?0:1,outgoing:r.sender===self?1:0});
 }
 return sessions;
}
