// Companion diaries live only inside the encrypted symptom log, never in
// the owner's episodes, medications, public timeline, or health statistics.
const clean=v=>String(v??"").trim();
export const emptyCompanionJournal=()=>({version:1,people:[],revisions:[]});
export function companionJournal(data){
 const j=data.companionJournal;
 if(j==null)return emptyCompanionJournal();
 if(j.version!==1||!Array.isArray(j.people)||!Array.isArray(j.revisions))throw Error("Unsupported companion journal. Existing records were not changed.");
 return j;
}
export function addCompanion(data,{id,name,consent},now=new Date().toISOString()){
 const j=companionJournal(data);
 if(!id||!clean(name)||consent!==true||j.people.some(p=>p.id===id))throw Error("Enter a name and confirm permission to keep the diary.");
 return {...data,companionJournal:{...j,people:[...j.people,{id,name:clean(name),permissionRecordedAt:now}]}};
}
const validDay=day=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(day||""))return false;const d=new Date(day+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===day;};
const validTime=t=>!t||/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function latestCompanionEntries(j,personId){
 const latest=new Map();for(const r of j.revisions){if(r.personId===personId)latest.set(r.entryId,r);}
 return [...latest.values()].sort((a,b)=>(b.day+"T"+b.time).localeCompare(a.day+"T"+a.time)||b.recordedAt.localeCompare(a.recordedAt));
}
export function recordCompanionEntry(data,input,now=new Date().toISOString()){
 const j=companionJournal(data),person=j.people.find(p=>p.id===input.personId);
 if(!person||input.consent!==true)throw Error("Confirm this person's permission before saving.");
 const {entryId,revisionId,personId,day,time="",endDay="",endTime="",source,precision,kind}=input;
 if(!entryId||!revisionId||j.revisions.some(r=>r.revisionId===revisionId))throw Error("Invalid entry identifier");
 const previous=latestCompanionEntries(j,personId).find(r=>r.entryId===entryId);
 if(j.revisions.some(r=>r.entryId===entryId&&r.personId!==personId))throw Error("Entry belongs to another person.");
 if(!validDay(day)||!validTime(time)||endDay&&!validDay(endDay)||!validTime(endTime)||endTime&&!endDay||endDay&&endDay<day||endDay===day&&time&&endTime&&endTime<time)throw Error("Check the occurrence date and time.");
 if(!["reported","observed"].includes(source)||!["exact","approximate","date-only"].includes(precision)||precision==="date-only"&&time||precision!=="date-only"&&!time)throw Error("Choose the source and time accuracy.");
 if(!["symptom","medication","impact"].includes(kind)||!clean(input.title))throw Error("Enter the symptom, medication or impact.");
 const severity=input.severity===""||input.severity==null?null:Number(input.severity);
 if(severity!==null&&(!Number.isInteger(severity)||severity<1||severity>10||kind!=="symptom"||source!=="reported"))throw Error("Use a reported severity of 1–10, or leave it unknown.");
 if(previous&&!clean(input.reason))throw Error("Explain the correction; the previous version will be retained.");
 const zone=clean(input.zone);try{new Intl.DateTimeFormat("en",{timeZone:zone}).format()}catch{throw Error("Choose a valid time zone.");}
 const r={entryId,revisionId,personId,previousRevisionId:previous?.revisionId||null,recordedAt:now,day,time,endDay,endTime,zone,precision,source,kind,title:clean(input.title),severity,notes:clean(input.notes),reason:previous?clean(input.reason):"",permissionConfirmed:true};
 return {...data,companionJournal:{...j,revisions:[...j.revisions,r]}};
}
export function companionExport(data,personId,now=new Date().toISOString()){
 const j=companionJournal(data),person=j.people.find(p=>p.id===personId);
 if(!person)throw Error("Select a person.");
 return {format:"FriendshipTree companion diary",version:1,exportedAt:now,notice:"Personal diary, not an independently verified medical record. Recorded-at times are device-generated. Reported and observed information are distinguished. Corrections retain previous revisions.",person,entries:latestCompanionEntries(j,personId),revisionHistory:j.revisions.filter(r=>r.personId===personId)};
}
