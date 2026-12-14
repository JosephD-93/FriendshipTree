import React,{useEffect,useRef,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {Fingerprint,KeyRound,Copy} from "lucide-react";
import {readHealthVault,HEALTH_VAULT_EVENT,HEALTH_VAULT_KEY} from "../services/privateHealthSyncCore.js";
import {makeHealthRecoveryCode,normalizeHealthCode,prepareHealthVault,notifyHealthVaultCreated} from "../services/healthVaultAccess.js";
import "./HealthVaultAccess.css";
const native=registerPlugin("PrivateActivityBiometric");
const supported=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("PrivateActivityBiometric");
const args=id=>({vaultId:id,scope:"health"});
const placeholder="00000000-0000-0000-0000-000000000000";
function read(){try{return readHealthVault(localStorage)}catch{return {broken:true}}}
export default function HealthVaultAccess({onUnlock,busy=false,error=""}){
 const [vault,setVault]=useState(read),[secret,setSecret]=useState(""),[code,setCode]=useState(""),[confirmed,setConfirmed]=useState(false),[enable,setEnable]=useState(true),[biometric,setBiometric]=useState({available:false,enrolled:false}),[working,setWorking]=useState(false),[notice,setNotice]=useState(""),[fallback,setFallback]=useState(false);
 const running=useRef(false),mounted=useRef(true);const id=vault?.config?.vaultId,existing=!!vault;
 useEffect(()=>{mounted.current=true;const refresh=()=>{setVault(read())};const storage=e=>{if(e.key===HEALTH_VAULT_KEY||e.key===null)refresh()};window.addEventListener(HEALTH_VAULT_EVENT,refresh);window.addEventListener("storage",storage);window.addEventListener("ft-health-profile-saved",refresh);return()=>{mounted.current=false;window.removeEventListener(HEALTH_VAULT_EVENT,refresh);window.removeEventListener("storage",storage);window.removeEventListener("ft-health-profile-saved",refresh)}},[]);
 useEffect(()=>{let alive=true;setBiometric({available:false,enrolled:false});if(supported())native.status(args(id||placeholder)).then(r=>{if(alive)setBiometric({available:!!r.available,enrolled:!!id&&!!r.enrolled})}).catch(()=>{});return()=>{alive=false}},[id]);
 useEffect(()=>{const clear=()=>{if(document.hidden&&!running.current){setSecret("");setCode("");setConfirmed(false)}};document.addEventListener("visibilitychange",clear);return()=>document.removeEventListener("visibilitychange",clear)},[]);
 const disabled=working||busy;
 async function run(fn){if(running.current||busy)return;running.current=true;setWorking(true);setNotice("");try{await fn()}catch(e){if(mounted.current){setNotice(e?.message||"Unable to unlock");setVault(read())}}finally{running.current=false;if(mounted.current)setWorking(false)}}
 async function fingerprint(){await run(async()=>{const r=await native.unlock(args(id));if(!mounted.current||document.hidden)return;const current=read();if(current?.config?.vaultId!==id)throw Error("Health records changed. Reopen the unlock panel.");await onUnlock(r.secret)})}
 async function manual(e){e.preventDefault();await run(async()=>{
  // Preserve exact existing passwords; normalize only a recognised recovery-code format.
  const entered=existing?secret:code||normalizeHealthCode(secret);let value=entered,v;
  if(existing){try{v=await prepareHealthVault(localStorage,value,id)}catch(e){const normalized=normalizeHealthCode(value);if(normalized===value)throw e;value=normalized;v=await prepareHealthVault(localStorage,value,id)}}
  else{if(!confirmed||!entered||!/^[a-f0-9]{4}(?:-[a-f0-9]{4}){7}$/.test(entered))throw Error("Save and enter a valid generated recovery code first.");v=await prepareHealthVault(localStorage,value);notifyHealthVaultCreated();if(mounted.current)setVault(v)}
  const vid=v.config.vaultId;
  if(enable&&biometric.available&&!biometric.enrolled){try{await native.enroll({...args(vid),secret:value});if(mounted.current)setBiometric({available:true,enrolled:true})}catch(e){if(mounted.current){setNotice("Records are safe. Fingerprint setup was not completed. Use your recovery code to try again.");setSecret("");setCode("");setConfirmed(false);setFallback(true)}return}}
  if(!mounted.current||document.hidden)return;
  const current=read();if(current?.config?.vaultId!==vid)throw Error("Health records changed. Reopen the unlock panel.");
  if(await onUnlock(value)){if(mounted.current){setSecret("");setCode("");setConfirmed(false)}}
 })}
 async function forget(){await run(async()=>{if(!window.confirm("Remove fingerprint access on this device? You will need your recovery code or existing passphrase."))return;await native.forget(args(id));if(mounted.current){setBiometric(b=>({...b,enrolled:false}));setFallback(true)}})}
 if(vault?.broken)return <p role="alert">Encrypted health records could not be read. Do not create a replacement vault.</p>;
 return <div className="ft-health-access">
 {existing?<><strong>Unlock health records</strong>{biometric.enrolled&&biometric.available&&<button type="button" className="ft-health-fingerprint" disabled={disabled} onClick={fingerprint}><Fingerprint size={22}/> Unlock with fingerprint</button>}{(!biometric.enrolled||!biometric.available||fallback)?<form onSubmit={manual}><label>Recovery code or existing passphrase<input aria-label="Recovery code or existing passphrase" type="password" autoComplete="current-password" value={secret} onChange={e=>setSecret(e.target.value)} disabled={disabled}/></label>{biometric.available&&!biometric.enrolled&&<label className="ft-health-access-check"><input type="checkbox" checked={enable} onChange={e=>setEnable(e.target.checked)} disabled={disabled}/> Enable fingerprint on this device</label>}<button disabled={disabled||!secret}>Unlock</button></form>:<button type="button" disabled={disabled} onClick={()=>setFallback(true)}><KeyRound size={16}/> Use recovery code instead</button>}{biometric.enrolled&&<button type="button" disabled={disabled} onClick={forget}>Remove fingerprint access</button>}</>:<>
 <strong>Set up private health records</strong><small>Use your fingerprint for everyday access. A generated recovery code protects your records when syncing or moving devices. If you already set up health records on another device, sync those before continuing.</small>
 {!code&&<button type="button" disabled={disabled} onClick={()=>{try{setCode(makeHealthRecoveryCode());setSecret("");setConfirmed(false)}catch{setNotice("Secure random generation unavailable")}}}><KeyRound size={18}/> Generate recovery code</button>}<form onSubmit={manual}>{code?<><output className="ft-health-recovery" aria-label="Recovery code">{code}</output><button type="button" disabled={disabled} onClick={async()=>{try{await navigator.clipboard.writeText(code);setNotice("Copied. Save it in your password manager and clear your clipboard.")}catch{setNotice("Copy unavailable. Write the recovery code down securely.")}}}><Copy size={16}/> Copy recovery code</button></>:<label>Or paste a recovery code you already generated<input type="password" autoComplete="off" value={secret} onChange={e=>{setSecret(e.target.value);setConfirmed(false)}} disabled={disabled}/></label>}<label className="ft-health-access-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={disabled}/> I have saved this code somewhere safe</label>{biometric.available?<label className="ft-health-access-check"><input type="checkbox" checked={enable} onChange={e=>setEnable(e.target.checked)} disabled={disabled}/> Enable fingerprint on this device</label>:<small>Fingerprint access is unavailable on this device. Use your recovery code to unlock.</small>}<button disabled={disabled||!confirmed||(!code&&!secret)}>Create private records</button></form>
 </>}{disabled&&<small role="status">Working…</small>}{(notice||error)&&<small role="status">{notice||error}</small>}
 </div>
}
