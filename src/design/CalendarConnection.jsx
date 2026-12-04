import React,{useEffect,useState} from "react";
import {RefreshCw,CalendarDays} from "lucide-react";
export default function CalendarConnection({connected,target,onTarget,onConnect,onRefresh,busy,error}){
  const [expanded,setExpanded]=useState(false),[calendars,setCalendars]=useState([]),[listError,setListError]=useState("");
  useEffect(()=>{if(!expanded||!connected)return;let cancelled=false;setListError("");(async()=>{try{const plugin=window.Capacitor?.Plugins?.CapacitorCalendar;const response=await plugin.listCalendars();if(!cancelled)setCalendars((response?.result||[]).filter(c=>c.allowsContentModifications!==false&&!c.isImmutable));}catch(e){if(!cancelled)setListError(e.message||String(e));}})();return()=>{cancelled=true}},[expanded,connected]);
  const button={background:"var(--cal-surface)",border:"1px solid var(--cal-grid)",color:"var(--cal-text)",borderRadius:7,padding:"7px 9px",fontSize:12,minHeight:34};
  return <div className="ft-cal-connection" style={{marginTop:6}}>
    <div style={{display:"flex",justifyContent:"flex-end",gap:5}}>
      <button type="button" style={{...button,display:"flex",alignItems:"center",gap:5}} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><CalendarDays size={15}/> {connected?(target?"Calendar linked":"Choose calendar"):"Connect calendar"}</button>
      {connected&&<button type="button" style={button} disabled={busy} onClick={()=>onRefresh()} aria-label="Refresh device calendar" title="Refresh device calendar"><RefreshCw size={15}/></button>}
    </div>
    {expanded&&<div style={{padding:8,marginTop:5,background:"var(--cal-surface)",border:"1px solid var(--cal-grid)",borderRadius:8,fontSize:12}}>
      {!connected?<><p style={{margin:"0 0 8px"}}>Allow Android calendar access to share events through your Google account.</p><button type="button" style={button} onClick={onConnect}>Connect calendar</button></>:<>
        <label style={{display:"block"}}>Calendar for new events
          <select style={{...button,display:"block",width:"100%",marginTop:5}} value={target||""} onChange={e=>onTarget(e.target.value)}>
            <option value="">Choose a calendar…</option>
            {calendars.map(c=><option key={c.id} value={String(c.id)}>{c.title}{c.accountName?" — "+c.accountName:""}</option>)}
          </select>
        </label>
        <p style={{margin:"6px 0 0",color:"var(--cal-muted)"}}>Choose the same Google account and calendar on both devices. Android handles cloud sync; existing local-only events are not automatically uploaded.</p>
        {listError&&<p role="alert">{listError}</p>}
      </>}
      {error&&<p role="alert">{error}</p>}
    </div>}
  </div>;
}
