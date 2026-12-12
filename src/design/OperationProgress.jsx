import React from "react";
import {formatElapsed} from "../services/syncProgressModel.js";
export function OperationProgressFrame({title,elapsed,children,tone="#64748b"}){
 return <div role="status" aria-live="polite" style={{margin:"8px 0",padding:10,border:"1px solid "+tone,borderRadius:"var(--ft-ui-card-radius,10px)",fontSize:"var(--ft-ui-caption,12px)",lineHeight:1.45}}>
 <style>{`@keyframes ft-backup-spin{to{transform:rotate(360deg)}}.ft-backup-spinner{width:14px;height:14px;box-sizing:border-box;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:ft-backup-spin .85s linear infinite;display:inline-block;flex-shrink:0}@media(prefers-reduced-motion:reduce){.ft-backup-spinner{animation:none}}`}</style>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:6}}><strong>{title}</strong><span>{formatElapsed(elapsed)}</span></div>
 {children}
 </div>;
}
export function OperationStageRow({label,status="pending",duration}){
 const active=status==="running",complete=status==="complete",warning=status==="attention";
 return <div style={{display:"flex",alignItems:"center",gap:8,margin:"5px 0",opacity:active||complete||warning?1:.65}}>
 {active?<span className="ft-backup-spinner" aria-hidden="true"/>:<span aria-hidden="true" style={{width:14,flexShrink:0,textAlign:"center",color:complete?"#22c55e":warning?"#f59e0b":"inherit"}}>{complete?"✓":status==="skipped"?"–":warning?"!":"○"}</span>}
 <span style={{flex:1,fontWeight:active?700:400}}>{label}{status==="skipped"?" · skipped":""}</span>
 {Number.isFinite(duration)&&<small>{formatElapsed(duration)}</small>}
 </div>;
}
