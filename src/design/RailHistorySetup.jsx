import React,{useEffect,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {Loader2,CheckCircle2,Eye,EyeOff} from "lucide-react";
const native=registerPlugin("RailHistory");
const yesterday=()=>{const d=new Date();d.setDate(d.getDate()-1);return d.toLocaleDateString("sv-SE")};
export default function RailHistorySetup(){
 const available=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("RailHistory");
 const [configured,setConfigured]=useState(false),[key,setKey]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[verified,setVerified]=useState(false),[from,setFrom]=useState("MAN"),[to,setTo]=useState("NMC"),[day,setDay]=useState(yesterday),[start,setStart]=useState("08:00"),[end,setEnd]=useState("09:00");
 useEffect(()=>{if(!available)return;let live=true;native.status().then(r=>{if(live)setConfigured(r.configured)}).catch(()=>{if(live)setNotice("Stored key status unavailable.")});return()=>{live=false}},[available]);
 const test=async()=>{setBusy(true);setNotice("");setVerified(false);try{const r=await native.test({key:key.trim(),from,to,date:day,start,end});setConfigured(r.configured);setVerified(true);setKey("");setShow(false);setNotice("Connection verified. "+r.services+" matching service groups returned. Consumer key saved securely on this device.")}catch(e){setNotice(e.message||"Connection test failed. Existing saved key is unchanged.")}finally{setBusy(false)}};
 const clear=async()=>{if(!window.confirm("Remove the saved rail consumer key from this device?"))return;setBusy(true);try{await native.clear();setKey("");setConfigured(false);setVerified(false);setNotice("Consumer key removed.")}catch(e){setNotice(e.message)}finally{setBusy(false)}};
 return <details className="ft-location-edit"><summary>Rail recognition · {verified?"Connected":configured?"Key saved":"Not connected"}</summary>
 <small>Historical Service Performance (HSP), National Rail / Rail Delivery Group. Use the consumer key for this specific RDM subscription. The consumer secret is not requested for this API-key test. No journey is automatically confirmed.</small>
 <a href="https://raildata.org.uk/dataProduct/P-2dfd6e84-c3e7-460f-8b3c-ac201d259f51/overview" target="_blank" rel="noopener noreferrer">Open HSP subscription / Specification</a>
 {!available?<small>Secure rail setup is available in the Android app only.</small>:<>
 <label>Consumer key<input type={show?"text":"password"} autoComplete="off" autoCorrect="off" spellCheck={false} value={key} onChange={e=>{setKey(e.target.value);setVerified(false)}} disabled={busy} placeholder={configured?"Key already saved — enter to replace":"Paste HSP consumer key"}/></label>
 <button type="button" disabled={busy} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={16}/>:<Eye size={16}/>} {show?"Hide key":"Show key"}</button>
 <small>Keys are encrypted with Android Keystore and only saved after a successful test. They are never synced to Drive or GitHub.</small>
 <details><summary>Test route and date</summary><label>From (CRS code)<input value={from} maxLength={3} onChange={e=>setFrom(e.target.value.toUpperCase())}/></label><label>To (CRS code)<input value={to} maxLength={3} onChange={e=>setTo(e.target.value.toUpperCase())}/></label><label>Historical date<input type="date" value={day} max={yesterday()} onChange={e=>setDay(e.target.value)}/></label><label>From time<input type="time" value={start} onChange={e=>setStart(e.target.value)}/></label><label>To time<input type="time" value={end} onChange={e=>setEnd(e.target.value)}/></label></details>
 <button type="button" disabled={busy||!configured&&!key.trim()} onClick={test}>{busy?<Loader2 size={16}/>:verified?<CheckCircle2 size={16}/>:null}{busy?"Testing connection…":"Test connection & save key"}</button>
 {configured&&<button type="button" disabled={busy} onClick={clear}>Remove saved key</button>}
 {notice&&<small role="status">{notice}</small>}
 <small>This is a connection test, not automatic historical journey matching. A valid response may contain no matching services.</small></>}
 </details>
}
