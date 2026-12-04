import React,{useState} from "react";
import {lifeTimeline,timelineCategories} from "./lifeTimeline.js";
import {weekTime} from "./calendarWeek.js";
import {CalendarPhotoTile} from "./CalendarPhotoView.jsx";
const colors={calendar:"#60a5fa",social:"#a78bfa",fitness:"#f59e0b",health:"#34d399",tasks:"#94a3b8",journal:"#f472b6"};
export default function LifeTimeline({day,palette,healthData,healthLoading,onRefreshHealth,onEvent,showPhotoImages=false,photoSettings,...data}){
  const [filters,setFilters]=useState(()=>timelineCategories.map(([key])=>key));
  const photoById=new Map((data.photos||[]).map(p=>["photo:"+String(p.key??p.id??p.captureDate??p.date),p]));
  const rows=lifeTimeline({day,healthData,...data}).filter(row=>filters.includes(row.category));
  const chip={border:"1px solid "+palette.grid,borderRadius:18,padding:"7px 10px",background:palette.surface,color:palette.text,fontSize:12};
  const group=(title,items)=>items.length>0&&<section aria-label={title}><h3 style={{fontSize:13,color:palette.muted,margin:"16px 0 8px"}}>{title}</h3>{items.map(row=><article key={row.id} style={{display:"grid",gridTemplateColumns:"52px minmax(0,1fr)",gap:8,marginBottom:8}}>
    <span style={{color:palette.muted,fontSize:12,paddingTop:12}}>{row.minute===null?"":weekTime(row.minute)}</span>
    <div style={{border:"1px solid "+palette.grid,borderLeft:"4px solid "+colors[row.category],borderRadius:9,background:palette.surface,padding:10,overflowWrap:"anywhere"}}>
      <strong style={{fontSize:14}}>{row.title}</strong>{showPhotoImages&&photoById.has(row.id)&&<CalendarPhotoTile photo={photoById.get(row.id)} photoSettings={photoSettings} style={{width:104,height:104,marginTop:6}}/>}
      {row.detail&&<p style={{margin:"4px 0",fontSize:12}}>{row.detail}</p>}
      <div style={{fontSize:11,color:palette.muted}}>{row.source} · {row.status}</div>
      {row.category==="calendar"&&<button type="button" style={{...chip,marginTop:6}} onClick={onEvent}>Open daily planner</button>}
    </div>
  </article>)}</section>;
  return <section style={{padding:12,color:palette.text,maxWidth:760,margin:"0 auto"}} aria-label="Life timeline">
    <h2 style={{fontSize:17,margin:"4px 0"}}>Life timeline</h2>
    <p style={{fontSize:12,color:palette.muted,margin:"4px 0 12px"}}>Recorded activities and scheduled events, together. Untimed entries are shown separately.</p>
    <div role="group" aria-label="Timeline filters" style={{display:"flex",flexWrap:"wrap",gap:6}}>{timelineCategories.map(([key,label])=><button key={key} type="button" aria-pressed={filters.includes(key)} style={{...chip,borderColor:filters.includes(key)?colors[key]:palette.grid,opacity:filters.includes(key)?1:.65}} onClick={()=>setFilters(prev=>prev.includes(key)?prev.filter(x=>x!==key):[...prev,key])}>{label}</button>)}</div>
    <div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8,marginTop:12}}>
      <button type="button" style={chip} disabled={healthLoading} onClick={()=>onRefreshHealth?.()}>{healthLoading?"Refreshing health…":healthData?.lastFetched?"Refresh Health Connect":"Connect Health Connect"}</button>
      <span style={{fontSize:11,color:palette.muted}} role="status">{healthData?.lastFetched?"Health cache updated "+new Date(healthData.lastFetched).toLocaleString("en-GB"):"No health data imported yet"}</span>
    </div>
    <p style={{fontSize:11,color:palette.muted}}>Health Connect uses the existing recent-data cache (up to seven days of workouts and daily totals). Missing readings are not counted as zero. No additional health cloud upload is enabled.</p>
    {group("By time",rows.filter(r=>r.minute!==null))}
    {group("Daily totals and untimed entries",rows.filter(r=>r.minute===null))}
    {!rows.length&&<p style={{textAlign:"center",padding:24,color:palette.muted}}>No matching entries for this date. Try another day or change the filters.</p>}
  </section>;
}
