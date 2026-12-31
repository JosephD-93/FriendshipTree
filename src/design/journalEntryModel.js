import {createVaultConfig,unlockVault,sealActivityPayload,openActivityPayload} from "../services/privateVault.js";
import {calendarDateKey} from "./calendarWeek.js";
import {journalDetails} from "./linkedJournal.js";
export const journalClock=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function journalTime(entry,day){
 if(journalClock(entry?.time))return entry.time;
 if(entry?.time==="")return "";
 const d=new Date(entry?.createdAt||"");return Number.isFinite(+d)&&calendarDateKey(d)===day?d.toTimeString().slice(0,5):"";
}
export function journalMinute(entry,day){const t=journalTime(entry,day);return t?Number(t.slice(0,2))*60+Number(t.slice(3)):null;}
export const journalVaultConfig=notes=>Object.values(notes||{}).flatMap(d=>d?.journal||[]).find(r=>r.private&&r.config)?.config||null;
export function putJournalEntry(notes,day,entry){const next=Object.fromEntries(Object.entries(notes||{}).map(([d,v])=>[d,Array.isArray(v?.journal)?{...v,journal:v.journal.filter(r=>r.id!==entry.id)}:v]));const current=next[day]||{};return {...next,[day]:{...current,journal:[...(current.journal||[]),entry].sort((a,b)=>String(a.createdAt||"").localeCompare(String(b.createdAt||"")))}};}
export function removeJournalEntry(notes,day,id){const current=notes?.[day]||{};return {...notes,[day]:{...current,journal:(current.journal||[]).filter(r=>r.id!==id)}};}
export function journalPlainEntry({id,createdAt,time,text,...details}){if(!id||!text?.trim())throw Error("Write a journal entry.");if(time&&!journalClock(time))throw Error("Choose a valid time.");return {id,createdAt,time:time||"",text:text.trim(),...journalDetails(details)};}
export async function protectJournalEntry(draft,config,key){const plain=journalPlainEntry(draft),payload=await sealActivityPayload(config,key,{id:plain.id,text:plain.text});return {id:plain.id,createdAt:plain.createdAt,time:plain.time,private:true,hideMarker:!!draft.hideMarker,config,payload};}
export async function revealJournalEntry(entry,key){if(!entry?.private||!entry.config||!entry.payload)throw Error("Invalid protected journal entry.");const plain=await openActivityPayload(entry.config,key,entry.payload);if(plain?.id!==entry.id||typeof plain.text!=="string")throw Error("Invalid protected journal entry.");return plain.text;}
export {createVaultConfig,unlockVault};
