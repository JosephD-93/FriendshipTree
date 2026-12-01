import React,{useState,useEffect} from "react";
import {createPortal} from "react-dom";
import {inspectPhoto} from "../services/photoFileInfo.js";
const dateLabel=value=>{if(!value)return "Not recorded";const d=new Date(value);return Number.isNaN(d.getTime())?String(value):/^\d{4}-\d{2}-\d{2}$/.test(value)?value:d.toLocaleString("en-GB");};
const bytesLabel=value=>value===null||value===""||value===undefined?"Not recorded":Number(value).toLocaleString("en-GB")+" bytes";
const button={padding:"10px 14px",borderRadius:9,border:"1px solid #64748b",background:"#273548",color:"white",cursor:"pointer",fontSize:13};
export function PhotoInformation({record,owner,onClose,onRepair}){
  const info=inspectPhoto(record);
  useEffect(()=>{
    const handler=e=>{if(e.key==="Escape"){e.stopImmediatePropagation();onClose();}};
    window.addEventListener("keydown",handler,true);
    return()=>window.removeEventListener("keydown",handler,true);
  },[onClose]);
  const fields=[["Original filename",info.filename||"Not recorded"],["Person / group",owner||record.nodeId||"Not recorded"],["Date taken",dateLabel(info.capture)],["Original file modified",dateLabel(info.modified)],["Imported into FriendshipTree",dateLabel(info.imported)],[info.recordDateLabel,dateLabel(info.recordDate)],["Original file type",info.originalMime||"Not recorded"],["Stored file type",info.declared],["Detected file signature",info.detected],["Original file size",bytesLabel(info.originalSize)],["Stored image size",bytesLabel(info.storedBytes)],["Record ID",info.key||"Not recorded"]];
  const [copied,setCopied]=useState(false);
  const copy=async()=>{try{await navigator.clipboard.writeText(fields.map(([k,v])=>k+": "+v).join("\n"));setCopied(true);}catch{setCopied(false);}};
  return createPortal(<div role="dialog" aria-modal="true" aria-label="Photo information" onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)onClose();}} style={{position:"fixed",inset:0,zIndex:11000,display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(0,0,0,.7)"}}>
    <section style={{width:"min(100%,440px)",maxHeight:"84dvh",overflowY:"auto",background:"#172033",color:"white",border:"1px solid #475569",borderRadius:15,padding:18}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}><strong style={{fontSize:18}}>Photo information</strong><button type="button" onClick={onClose} style={button}>Close</button></div>
      <p style={{fontSize:13,color:"#cbd5e1",lineHeight:1.5}}>{info.diagnosis}</p>
      <dl style={{fontSize:13,margin:0}}>{fields.map(([label,value])=><div key={label} style={{padding:"8px 0",borderBottom:"1px solid #334155"}}><dt style={{color:"#94a3b8",fontSize:11}}>{label}</dt><dd style={{margin:"3px 0 0",overflowWrap:"anywhere",userSelect:"text"}}>{value}</dd></div>)}</dl>
      <p style={{fontSize:11,color:"#94a3b8"}}>Older photos may not have retained their original filename or dates. File modification, import and capture dates are different.</p>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" style={button} onClick={copy}>{copied?"Copied":"Copy details"}</button>{onRepair&&info.detected!=="Unknown"&&info.detected!==info.declared&&<button type="button" style={button} onClick={()=>{onRepair(record.dataUrl.replace(/^data:[^;,]+/, "data:"+info.detected));onClose();}}>Correct stored file type</button>}</div>
    </section>
  </div>,document.body);
}
export function FailedPhotoViewer({record,owner,style}){
  const src=record?.dataUrl;
  const [failed,setFailed]=useState(null),[infoOpen,setInfoOpen]=useState(false);
  const error=!src||failed===src;
  return <>{error?<div style={{textAlign:"center",color:"#cbd5e1",padding:16}}><div style={{fontSize:32}}>!</div><p>Unable to display photo</p><button type="button" style={button} onClick={()=>setInfoOpen(true)}>View file information</button></div>:<img src={src} alt="" style={style} onError={()=>setFailed(src)}/>} {infoOpen&&<PhotoInformation record={record} owner={owner} onClose={()=>setInfoOpen(false)}/>}</>;
}
