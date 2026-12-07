import React,{useState} from "react";
import {travelNative,travelAvailable,useTravelEvidence} from "./useTravelEvidence.js";
export default function WifiPlaceSettings({places=[]}){
 const status=useTravelEvidence(),wifi=status?.wifi;
 const [placeId,setPlaceId]=useState(""),[scope,setScope]=useState("ap"),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const run=async f=>{setBusy(true);try{await f();setNotice("");window.dispatchEvent(new Event("ft-travel-settings-changed"))}catch(e){setNotice(e?.message||"Could not update Wi-Fi evidence")}finally{setBusy(false)}};
 if(!travelAvailable())return null;
 const current=wifi?.current,known=places.filter(p=>p.status==="recognised");
 const refresh=()=>window.dispatchEvent(new Event("ft-travel-settings-changed"));
 return <details className="ft-location-edit"><summary>Wi-Fi location recognition</summary>
 <small>Optional indoor location evidence. Only associated Wi-Fi connections are saved (up to 30 days, 2,000 intervals, on this device). No network scans, passwords or browsing history. Requires precise location permission and the running location recorder.</small>
 <label><input type="checkbox" checked={!!wifi?.enabled} disabled={busy||!wifi} onChange={e=>{const enabled=e.target.checked;run(()=>travelNative.wifiEnable({enabled}))}}/> Record linked Wi-Fi connections</label>
 <small>{!wifi?"Reading settings…":!wifi.permission?"Precise location permission or device location is off.":!wifi.enabled?"Wi-Fi recording is off.":!wifi.running?"Start location recording to monitor Wi-Fi.":"Wi-Fi monitor running."}</small>
 <button type="button" disabled={busy} onClick={refresh}>Refresh connection</button>
 {current?<><strong>Connected: {current.name}</strong><label>Associate with saved place<select value={placeId} onChange={e=>setPlaceId(e.target.value)}><option value="">Choose a place</option>{known.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <label>Match by<select value={scope} onChange={e=>setScope(e.target.value)}><option value="ap">This access point (strong evidence)</option><option value="network">All access points with this network name</option></select></label>
 <small>{scope==="network"?"Useful across school buildings. A shared network name is used only to support gaps between matching stays, not as proof of location on its own.":"For mesh Wi-Fi, link each access point as you encounter it. Associations start now, not before."}</small>
 <button type="button" disabled={busy||!placeId} onClick={()=>{const place=known.find(p=>p.id===placeId);if(place&&window.confirm("Associate "+current.name+" with "+place.name+"? Only future observations will be recorded."))run(()=>travelNative.wifiLink({placeId,scope,expected:scope==="ap"?current.ap:current.ssid}))}}>Link current Wi-Fi</button></>:<small>Connect to your home or workplace Wi-Fi and refresh. If Android hides the network identity, check precise location permission.</small>}
 <strong>Linked networks</strong>{Object.entries(wifi?.links||{}).map(([id,l])=><div key={id} className="ft-location-row"><small>{l.name} · {known.find(p=>p.id===l.placeId)?.name||"Place unavailable"} · {l.scope==="ap"?"Access point":"Network name"}</small><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Remove this link and its recorded connection evidence?"))run(()=>travelNative.wifiUnlink({id}))}}>Remove</button></div>)}
 <small>{wifi?.intervals?.length||0} recorded connection intervals</small><button type="button" disabled={busy||!wifi} onClick={()=>{if(window.confirm("Clear all Wi-Fi associations and connection evidence? GPS records are retained."))run(()=>travelNative.wifiClear())}}>Clear Wi-Fi evidence</button>{notice&&<small role="status">{notice}</small>}
 </details>;
}
