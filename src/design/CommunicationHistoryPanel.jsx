import React,{useState} from "react";
import {parseSocialHistory,summarizeSocialHistory} from "./socialHistoryImport.js";
import {Capacitor,registerPlugin} from "@capacitor/core";
const native=registerPlugin("CommunicationHistory");
const normalize=value=>{let n=String(value||"").replace(/[^0-9]/g,"");if(n.startsWith("0044"))n="0"+n.slice(4);else if(n.startsWith("44")&&n.length===12)n="0"+n.slice(2);return n.length>=7?n:""};
export default function CommunicationHistoryPanel({node}){
 const [rows,setRows]=useState([]),[error,setError]=useState(""),[days,setDays]=useState(30),[busy,setBusy]=useState(false);
 const [platform,setPlatform]=useState("WhatsApp"),[imported,setImported]=useState([]),[self,setSelf]=useState("");
 const importFile=async file=>{if(!file)return;setImported([]);setSelf("");setError("");try{if(file.size>25*1024*1024)throw Error("Select an extracted text or JSON file under 25 MB.");const parsed=parseSocialHistory(await file.text(),platform);if(new Set(parsed.map(r=>r.sender)).size!==2)throw Error("Select a two-person conversation.");setImported(parsed);}catch(e){setError(e.message||"Import failed")}};
 const load=async source=>{setBusy(true);setError("");try{const number=normalize(node.phone);if(!number)throw Error("Add a phone number to this profile first.");const result=await native.authorize({source,since:Date.now()-days*86400000});setRows((result.rows||[]).filter(r=>normalize(r.number)===number).map(r=>({...r,source})));}catch(e){setError(e.message||"History unavailable")}finally{setBusy(false)}};
 return <details className="ft-profile-details"><summary>Communication history</summary><div style={{display:"grid",gap:8,padding:8}}>
 <small>Read-only preview. No message contents or automatic points. Phone history is matched to this profile's phone number.</small>
 {Capacitor.getPlatform()==="android"&&<><label>History period <select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option></select></label><button disabled={busy} onClick={()=>load("calls")}>Read phone calls</button><button disabled={busy} onClick={()=>load("sms")}>Read SMS</button></>}
 {rows.map(r=><div key={r.id}><b>{r.source==="calls"?"Call":"SMS"} · {r.direction}</b> · {new Date(r.ts).toLocaleString("en-GB")}{r.durationSeconds!=null?" · "+Math.round(r.durationSeconds/60)+" min":""}</div>)}
 {error&&<small role="alert">{error}</small>}
 <strong>Social history exports</strong><small>Request JSON for Meta messages. WhatsApp exports are per conversation. Extract ZIP archives first and select individual conversation files.</small>
 <a href="https://accountscenter.facebook.com/info_and_permissions/" target="_blank" rel="noreferrer">Messenger export settings</a>
 <a href="https://accountscenter.instagram.com/info_and_permissions/" target="_blank" rel="noreferrer">Instagram export settings</a>
 <a href="https://faq.whatsapp.com/1180414079177245" target="_blank" rel="noreferrer">WhatsApp chat export instructions</a>
 <label>Import platform <select value={platform} onChange={e=>{setPlatform(e.target.value);setImported([]);setSelf("")}}><option>WhatsApp</option><option>Messenger</option><option>Instagram</option></select></label>
 <input type="file" accept=".txt,.json,text/plain,application/json" onChange={e=>{importFile(e.target.files?.[0]);e.target.value=""}}/>
 {imported.length>0&&<><label>Which participant is you? <select value={self} onChange={e=>setSelf(e.target.value)}><option value="">Choose your name</option>{[...new Set(imported.map(r=>r.sender))].map(n=><option key={n}>{n}</option>)}</select></label><small>{imported.length} messages found. Preview only; no scores changed.</small>{self&&summarizeSocialHistory(imported,self).slice(-100).reverse().map(s=><div key={s.start}>{new Date(s.start).toLocaleString("en-GB")} · {s.incoming} received · {s.outgoing} sent</div>)}</>}
 </div></details>;
}
