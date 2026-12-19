import {WATCH_EVENT,watchEntry,editWatchSession,watchTitleId,watchSyncRows,validateWatchSyncRows,restoreWatchPoster} from "./watchJournalModel.js";
import {equal} from "../services/recordExchangeCore.js";
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open("ft_watch_journal_v1",1);r.onupgradeneeded=()=>r.result.createObjectStore("titles",{keyPath:"id"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function transaction(mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction("titles",mode),store=tx.objectStore("titles");let result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Watch journal transaction cancelled"));const fail=e=>{reject(e);try{tx.abort()}catch{}};try{fn(store,v=>{result=v},fail)}catch(e){fail(e)}})}finally{db.close()}}
export const getWatchJournal=()=>transaction("readonly",(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result||[])});
export async function saveWatchEntry(draft,existingId){const result=await transaction("readwrite",(s,set,fail)=>{const id=existingId||watchTitleId(draft.kind==="series"?"series":"film",draft.title,draft.year,draft.providerId),r=s.get(id);r.onsuccess=()=>{try{const value=watchEntry(draft,r.result);s.put(value);set(value)}catch(e){fail(e)}}});window.dispatchEvent(new Event(WATCH_EVENT));return result}
export async function deleteWatchEntry(id){await transaction("readwrite",s=>s.delete(id));window.dispatchEvent(new Event(WATCH_EVENT))}
export async function deleteWatchSession(id,sessionId){await transaction("readwrite",(s,set)=>{const r=s.get(id);r.onsuccess=()=>{if(r.result)s.put({...r.result,updated:Date.now(),sessions:r.result.sessions.filter(x=>x.id!==sessionId)})}});window.dispatchEvent(new Event(WATCH_EVENT))}

export async function applyWatchJournalSync(rows,expected){validateWatchSyncRows(rows);await transaction("readwrite",(s,set,fail)=>{const req=s.getAll();req.onsuccess=()=>{try{const old=req.result||[];if(!equal(watchSyncRows(old),expected))throw Error("Watch journal changed during sync; retry");const previous=new Map(old.map(r=>[r.id,r]));const incoming=new Set(rows.map(r=>r.id));for(const r of old)if(!incoming.has(r.id))s.delete(r.id);for(const row of rows)s.put(restoreWatchPoster(row,previous.get(row.id)));set(true)}catch(e){fail(e)}}});window.dispatchEvent(new Event(WATCH_EVENT));}

export async function updateWatchSession(id,sessionId,changes){
 const result=await transaction("readwrite",(s,set,fail)=>{const r=s.get(id);r.onsuccess=()=>{try{const value=editWatchSession(r.result,sessionId,changes);s.put(value);set(value)}catch(e){fail(e)}}});
 window.dispatchEvent(new Event(WATCH_EVENT));return result;
}
