import React,{useId,useState} from "react";
export function SyncSectionTitle({title,children}){
 const [open,setOpen]=useState(false),id=useId();
 return <div style={{marginBottom:6}}>
  <div style={{display:"flex",alignItems:"center",gap:6,justifyContent:"space-between"}}>
   <strong style={{fontSize:"var(--ft-ui-body,14px)",overflowWrap:"anywhere"}}>{title}</strong>
   <button type="button" aria-label={(open?"Hide":"Show")+" information about "+title} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)} style={{border:"1px solid currentColor",borderRadius:"50%",background:"transparent",color:"inherit",width:26,height:26,flexShrink:0,fontSize:14,fontWeight:700,padding:0,cursor:"pointer",display:"grid",placeItems:"center"}}>?</button>
  </div>
  <div id={id} hidden={!open} style={{display:open?"block":"none",marginTop:6,padding:8,border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)",fontSize:"var(--ft-ui-caption,12px)",lineHeight:1.5,overflowWrap:"anywhere"}}>{children}</div>
 </div>;
}
export function SyncSettingsGroup({title,help,collapsible=false,children}){
 const [expanded,setExpanded]=useState(!collapsible),id=useId();
 return <section className="ft-sync-settings-group" style={{marginTop:"var(--ft-ui-space-large,16px)",padding:"var(--ft-ui-space,8px)",border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-card-radius,14px)",background:"var(--ft-ui-surface,transparent)",minWidth:0}}>
  <SyncSectionTitle title={title}>{help}</SyncSectionTitle>
  {collapsible&&<button type="button" aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)} style={{width:"100%",padding:8,background:"transparent",color:"inherit",border:"1px solid var(--ft-ui-grid,#64748b)",borderRadius:"var(--ft-ui-radius,8px)",textAlign:"left",cursor:"pointer"}}>{expanded?"▾ Hide tools":"▸ Show tools"}</button>}
  <div id={id} hidden={!expanded} style={{display:expanded?"block":"none"}}>{children}</div>
 </section>;
}
