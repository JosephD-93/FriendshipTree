// Protect copies by exact stable identity; unrelated entries are not erased.
export const REDACTION_KEY="ft_journal_redactions_v1",NOTES_KEY="ft_planner_notes";
const ledger=storage=>{const raw=storage.getItem(REDACTION_KEY);if(!raw)return {};const value=JSON.parse(raw);if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid journal privacy ledger.");return value;};
export function redactJournalNotes(notes,redactions,{preserve=true}={}){
 const next={...notes};
 for(const [day,data] of Object.entries(notes||{})){if(!Array.isArray(data?.journal))continue;const rows=data.journal.filter(row=>!Object.hasOwn(redactions,String(row.id)));if(rows.length!==data.journal.length)next[day]={...data,journal:rows};}
 for(const [id,item] of Object.entries(redactions)){if(!item.entry||!item.day)continue;if(!preserve&&!Object.values(notes||{}).some(d=>d?.journal?.some(r=>String(r.id)===id)))continue;const day=next[item.day]||{};next[item.day]={...day,journal:[...(day.journal||[]),item.entry]};}
 return next;
}
export function guardJournalRaw(raw,storage=globalThis.localStorage,options){const redactions=ledger(storage);if(!Object.keys(redactions).length)return raw;return JSON.stringify(redactJournalNotes(raw==null?{}:JSON.parse(raw),redactions,options));}
export function registerJournalChange(day,entry,id,storage=globalThis.localStorage){
 const key=String(entry?.id||id||"");if(!key)throw Error("Missing journal identity.");const records=ledger(storage);
 if(entry?.private){if(Object.hasOwn(entry,"text")||!entry.payload)throw Error("Protected journal must be encrypted.");records[key]={day,entry};}
 else if(entry){if(!Object.hasOwn(records,key))return;delete records[key];}
 else{if(!Object.hasOwn(records,key))return;records[key]={deleted:true};}
 storage.setItem(REDACTION_KEY,JSON.stringify(records));const raw=storage.getItem(NOTES_KEY),safe=guardJournalRaw(raw,storage);if(safe!==null)storage.setItem(NOTES_KEY,safe);
}
