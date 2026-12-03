import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {getVaultConfig,createVaultConfig,installVaultConfig,unlockVault,getVaultIds,getVaultRecord,storeVaultRecord,sealPrivatePhoto,openPrivatePhoto,PRIVATE_IMAGE_MAX_BYTES,validSecret} from "../services/privateVault.js";
import "./PrivateGallery.css";
const readFile=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("Could not read photo"));reader.readAsDataURL(file)});
export default function PrivateGallery({node,palette}){
  const [visible,setVisible]=useState(false),[configured,setConfigured]=useState(null),[unlocked,setUnlocked]=useState(false),[secret,setSecret]=useState(""),[repeat,setRepeat]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[ids,setIds]=useState([]),[index,setIndex]=useState(-1),[image,setImage]=useState(null);
  const session=useRef(0),keys=useRef(null),attempt=useRef(0),blockedUntil=useRef(0),running=useRef(false);
  const close=()=>{session.current++;keys.current=null;running.current=false;setVisible(false);setUnlocked(false);setSecret("");setRepeat("");setIds([]);setIndex(-1);setImage(null);setError("");setBusy(false);setConfigured(null)};
  useEffect(()=>{
    const background=()=>{if(document.hidden)close()};
    const escape=e=>{if(e.key==="Escape")close()};
    document.addEventListener("visibilitychange",background);document.addEventListener("keydown",escape);window.addEventListener("pagehide",close);
    return()=>{session.current++;keys.current=null;running.current=false;document.removeEventListener("visibilitychange",background);document.removeEventListener("keydown",escape);window.removeEventListener("pagehide",close)};
  },[node.id]);
  const begin=async()=>{
    const token=++session.current;setVisible(true);setConfigured(null);setError("");
    try{const config=await getVaultConfig();if(token===session.current)setConfigured(!!config)}
    catch(e){if(token===session.current)setError(e.message)}
  };
  const authenticate=async e=>{
    e.preventDefault();if(running.current||configured===null)return;
    if(Date.now()<blockedUntil.current){setError("Too many attempts. Try again in a moment.");return}
    if(!validSecret(secret)){setError("Use six or more digits, or a passphrase of at least 12 characters.");return}
    if(!configured&&secret!==repeat){setError("The entries do not match.");return}
    const token=session.current;running.current=true;setBusy(true);setError("");setSecret("");setRepeat("");
    try{
      let config=await getVaultConfig(),key;
      if(config)key=await unlockVault(config,secret);
      else{if(configured)throw Error("Private gallery configuration changed");({config,key}=await createVaultConfig(secret));if(token!==session.current)return;await installVaultConfig(config)}
      if(token!==session.current)return;
      const list=await getVaultIds(node.id);if(token!==session.current)return;
      attempt.current=0;blockedUntil.current=0;keys.current={config,key};setIds(list);setUnlocked(true);
    }catch(e){if(token===session.current){attempt.current++;blockedUntil.current=Date.now()+Math.min(30000,1000*2**Math.min(attempt.current,5));setError(e.message||"Unable to unlock")}}
    finally{if(token===session.current){running.current=false;setBusy(false)}}
  };
  const add=async e=>{
    const file=e.target.files?.[0];e.target.value="";if(!file||!keys.current||running.current)return;
    if(file.size>PRIVATE_IMAGE_MAX_BYTES){setError("Choose a photo under 20 MB.");return}
    const token=session.current,{config,key}=keys.current;running.current=true;setBusy(true);setError("");
    try{
      const dataUrl=await readFile(file);if(token!==session.current)return;
      const record=await sealPrivatePhoto(config,key,node.id,dataUrl);if(token!==session.current)return;
      await storeVaultRecord(record);if(token!==session.current)return;
      const list=await getVaultIds(node.id);if(token!==session.current)return;
      setIds(list);setIndex(-1);setImage(null);
    }catch(e){if(token===session.current)setError(e.message||"Photo was not saved")}
    finally{if(token===session.current){running.current=false;setBusy(false)}}
  };
  const view=async i=>{
    if(!keys.current||running.current||i<0||i>=ids.length)return;
    const token=session.current,{config,key}=keys.current;running.current=true;setBusy(true);setImage(null);setError("");
    try{const record=await getVaultRecord(ids[i]);if(token!==session.current)return;if(!record||record.owner!==node.id)throw Error("Photo is unavailable");const clear=await openPrivatePhoto(config,key,record);if(token===session.current){setImage(clear);setIndex(i)}}
    catch(e){if(token===session.current)setError(e.message||"Unable to open photo")}
    finally{if(token===session.current){running.current=false;setBusy(false)}}
  };
  const styles={"--vault-bg":palette.bg,"--vault-frame":palette.headerBg,"--vault-text":palette.bodyText,"--vault-muted":palette.secondText,"--vault-accent":palette.accent,"--vault-border":palette.border};
  return <div className="ft-private-entry" style={styles}>
    <button type="button" className="ft-private-trigger" aria-label="Private photos" onClick={begin}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1"/></svg></button>
    {visible&&createPortal(<div className="ft-private-backdrop" style={styles} onClick={e=>{if(e.target===e.currentTarget)close()}}><section className="ft-private-dialog" role="dialog" aria-modal="true" aria-label="Private photos"><header><strong>Private photos</strong><button type="button" onClick={close} aria-label="Lock and close">Lock ×</button></header>
      {configured===null?<p>{error||"Checking private gallery…"}</p>:!unlocked?<form onSubmit={authenticate}>
        <h3>{configured?"Unlock":"Create private gallery"}</h3>
        {!configured&&<p>One PIN or passphrase for all profiles. A long passphrase is safer than a PIN. It cannot be recovered. If you already created a vault on another device, close this and sync it from Settings first.</p>}
        <label>PIN or passphrase<input type="password" value={secret} onChange={e=>setSecret(e.target.value)} autoComplete={configured?"current-password":"new-password"} maxLength={128} required/></label>
        {!configured&&<label>Confirm PIN or passphrase<input type="password" value={repeat} onChange={e=>setRepeat(e.target.value)} autoComplete="new-password" maxLength={128} required/></label>}
        <button type="submit" disabled={busy}>{busy?"Checking…":configured?"Unlock":"Create vault"}</button>
      </form>:<div className="ft-private-content">
        <p>{node.label} · {ids.length} private {ids.length===1?"photo":"photos"}</p>
        <p>Import directly into encrypted storage. Photos already in public galleries, device photo apps or older backups are not removed.</p>
        <label className="ft-private-import">Import private photo<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,image/bmp" onChange={add} disabled={busy}/></label>
        {!!ids.length&&<div className="ft-private-nav"><button disabled={busy||index<=0} onClick={()=>view(index-1)}>‹</button><button disabled={busy} onClick={()=>view(index<0?0:index)}>{index<0?"View photos":(index+1)+" / "+ids.length}</button><button disabled={busy||index>=ids.length-1} onClick={()=>view(index+1)}>›</button></div>}
        {image&&<img className="ft-private-image" src={image} alt="Private photo" onError={()=>{setImage(null);setError("This photo format cannot be displayed on this device.")}}/>}
        {busy&&<p role="status">Working securely…</p>}
      </div>}
      {error&&configured!==null&&<p role="alert">{error}</p>}
    </section></div>,document.body)}
  </div>;
}
