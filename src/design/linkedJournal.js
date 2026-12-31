export const journalKinds=["Memory","Review","Emotion","Highlight","Reflection"];
export function journalLinks(value){return [...new Set((Array.isArray(value)?value:[]).filter(x=>typeof x==="string"&&/^(event|place|journey|food):.+$/.test(x)))].slice(0,50);}
export function journalDetails(value={}){const links=journalLinks(value.links),kind=journalKinds.includes(value.kind)?value.kind:"Memory",rating=Number.isInteger(value.rating)&&value.rating>=1&&value.rating<=5?value.rating:0;return {...(links.length?{links}:{}),...(kind!=="Memory"?{kind}:{}),...(rating?{rating}:{})};}
export function journalSubject(type,id,title,start=null,end=null){if(id==null||id===""||!title||!["event","place","journey","food"].includes(type))return null;return {key:type+":"+String(id),type,title:String(title),start:Number.isFinite(start)?start:null,end:Number.isFinite(end)?end:null};}
export function journalSubjects(rows){return [...new Map(rows.filter(Boolean).map(row=>[row.key,row])).values()].sort((a,b)=>(a.start??1440)-(b.start??1440));}
export function linkedEntries(entries,key){return entries.filter(e=>!e.private&&journalLinks(e.links).includes(key));}
export function otherEntries(entries,subjects){const keys=new Set(subjects.map(s=>s.key));return entries.filter(e=>e.private||!journalLinks(e.links).some(k=>keys.has(k)));}

// Event notes are read directly from their source, never copied to a journal record.
export function eventJournalSubject(event,start=null,end=null){if(!event||event.private||event.privacyVersion||event.plannerStatus==="scrapped")return null;const s=journalSubject("event",event.id,event.title,start,end);if(!s)return null;return {...s,...(typeof event.notes==="string"&&event.notes.trim()?{notes:event.notes.trim()}:{}),...(/^#[0-9a-f]{6}$/i.test(event.color||"")?{color:event.color}:{})};}
