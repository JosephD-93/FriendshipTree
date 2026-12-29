import React,{useState,useRef,useEffect} from "react";
import {createPortal} from "react-dom";
import {BookOpen,Check,Fingerprint,Lock,X} from "lucide-react";
import {registerPlugin,Capacitor} from "@capacitor/core";
import {designVariables} from "./appearance.js";
import {calendarDateKey} from "./calendarWeek.js";
import {journalTime,journalVaultConfig,journalPlainEntry,protectJournalEntry,revealJournalEntry,createVaultConfig,unlockVault} from "./journalEntryModel.js";
import "./JournalEntryEditor.css";
const bio=registerPlugin("PrivateActivityBiometric");
const available=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("PrivateActivityBiometric");
export function JournalMarker({entry,size=18}){return entry.private?<Lock size={size}/>:<BookOpen size={size}/>;}
export default function JournalEntryEditor({day,entry,notes,palette:p,initialTime="",onSave,onRemove,onClose}){
 const locked=!!entry?.private;
 const [text,setText]=useState(locked?"":entry?.text||""),[time,setTime]=useState(()=>entry?journalTime(entry,day):initialTime||(calendarDateKey(new Date())===day?new Date().toTimeString().slice(0,5):""));
 const [protect,setProtect]=useState(locked),[hideMarker,setHideMarker]=useState(!!entry?.hideMarker),[revealed,setRevealed]=useState(!locked),[secret,setSecret]=useState(""),[repeat,setRepeat]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[status,setStatus]=useState({available:false,enrolled:false}),[enroll,setEnroll]=useState(true);
 const [config,setConfig]=useState(()=>entry?.config||journalVaultConfig(notes)),key=useRef(null),alive=useRef(true),pending=useRef(false),closed=useRef(false);
 const close=()=>{closed.current=true;key.current=null;setText("");setSecret("");setRepeat("");onClose();};
 useEffect(()=>{alive.current=true;const hide=()=>{if(document.hidden&&!pending.current)close()};document.addEventListener("visibilitychange",hide);window.addEventListener("pagehide",close);return()=>{alive.current=false;key.current=null;document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",close)}},[]);
 useEffect(()=>{let active=true;if(available()){bio.status({vaultId:config?.vaultId||"00000000-0000-0000-0000-000000000000"}).then(s=>{if(active)setStatus(s)}).catch(()=>{});}return()=>{active=false}},[config]);
 const run=async fn=>{if(pending.current)return;pending.current=true;setBusy(true);setError("");try{await fn()}catch(e){if(alive.current&&!closed.current)setError(e.message||"Journal access failed")}finally{pending.current=false;if(alive.current&&!closed.current){setBusy(false);if(document.hidden)close();}}};
 const current=()=>alive.current&&!closed.current&&!document.hidden;
 async function obtain(useFingerprint,allowCreate){
  if(key.current&&config)return {config,key:key.current};
  let c=config,k,pass=secret;
  if(useFingerprint){if(!c||!status.enrolled)throw Error("Set up fingerprint access first.");pass=(await bio.unlock({vaultId:c.vaultId})).secret;}
  if(!current())throw Error("Journal closed.");
  if(c){k=await unlockVault(c,pass);}else{if(!allowCreate)throw Error("Journal access has not been configured.");if(secret!==repeat)throw Error("Access codes do not match.");const result=await createVaultConfig(pass);c=result.config;k=result.key;}
  if(!current())throw Error("Journal closed.");
  if(!useFingerprint&&enroll&&status.available&&!status.enrolled){await bio.enroll({vaultId:c.vaultId,secret:pass});if(!current())throw Error("Journal closed.");setStatus({available:true,enrolled:true});}
  setConfig(c);key.current=k;setSecret("");setRepeat("");return {config:c,key:k};
 }
 const unlock=useFingerprint=>run(async()=>{const access=await obtain(useFingerprint,false);const value=await revealJournalEntry(entry,access.key);if(!current())return;setText(value);setRevealed(true);});
 const save=useFingerprint=>run(async()=>{if(!revealed)throw Error("Unlock this entry first.");const draft={id:entry?.id||crypto.randomUUID(),createdAt:entry?.createdAt||new Date().toISOString(),time,text,hideMarker};let next=journalPlainEntry(draft);if(protect){const access=await obtain(useFingerprint,true);next=await protectJournalEntry(draft,access.config,access.key);}if(!current())return;await onSave(next);close();});
 const credentials=<>{!status.enrolled&&<small>{config?"Enter your journal access code.":"Create a recovery code: at least six digits or a 12-character passphrase. Keep it safe."}</small>}<label>Journal access code<input type="password" autoComplete="off" value={secret} onChange={e=>setSecret(e.target.value)}/></label>{!config&&<label>Repeat access code<input type="password" autoComplete="off" value={repeat} onChange={e=>setRepeat(e.target.value)}/></label>}{status.available&&!status.enrolled&&<label className="ft-journal-toggle"><span>Enable fingerprint access</span><input type="checkbox" checked={enroll} onChange={e=>setEnroll(e.target.checked)}/></label>}</>;
 const needAccess=protect&&!key.current;
 return createPortal(<div className="ft-journal-overlay" style={{...designVariables(p),"--journal-bg":p.frame,"--journal-field":p.surface,"--journal-text":p.text,"--journal-muted":p.muted,"--journal-border":p.grid,"--journal-accent":p.accent}} onClick={e=>{if(e.target===e.currentTarget&&!busy)close()}}><section role="dialog" aria-modal="true" aria-label={entry?"Edit journal entry":"New journal entry"} className="ft-journal-sheet"><header><button type="button" aria-label="Close journal" onClick={close}><X size={22}/></button><strong>{entry?"Journal entry":"New journal entry"}</strong>{revealed&&<button type="button" className="ft-journal-save" aria-label="Save journal entry" disabled={busy||!text.trim()||needAccess&&!secret&&!status.enrolled} onClick={()=>save(needAccess&&status.enrolled&&!secret)}><Check size={24}/></button>}</header>
 {!revealed?<><small>Protected journal entry. Authenticate to read or edit it.</small>{status.enrolled&&<button type="button" disabled={busy} onClick={()=>unlock(true)}><Fingerprint size={20}/> Unlock with fingerprint</button>}{credentials}<button type="button" disabled={busy||!secret} onClick={()=>unlock(false)}>Unlock with access code</button></>:<><label>Time (optional)<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label><textarea aria-label="Journal thoughts" value={text} onChange={e=>setText(e.target.value)} rows={8} placeholder="What is on your mind?" autoComplete="off" spellCheck={!protect}/><label className="ft-journal-toggle"><Fingerprint size={20}/><span>Protect this entry</span><input type="checkbox" checked={protect} onChange={e=>{setProtect(e.target.checked);if(!e.target.checked)setHideMarker(false)}}/></label>{protect&&<><label className="ft-journal-toggle"><span>Hide marker from Daily</span><input type="checkbox" checked={hideMarker} onChange={e=>setHideMarker(e.target.checked)}/></label><small>Text is encrypted before it is saved. Only the entry date and optional time remain visible.</small>{needAccess&&credentials}</>}{entry&&onRemove&&<button type="button" disabled={busy} className="ft-journal-remove" onClick={()=>{if(window.confirm("Delete this journal entry?"))run(async()=>{await onRemove(entry.id);close()})}}>Delete entry</button>}</>}{error&&<small role="alert" className="ft-journal-error">{error}</small>}</section></div>,document.body);
}
