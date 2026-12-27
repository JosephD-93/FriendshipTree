import React,{useState,useEffect,useRef} from "react";
import {ArrowLeftRight,RefreshCw,Calculator,ChevronDown,ChevronUp} from "lucide-react";
import {readFx,writeFx,currencyForZone,currencyCodes,pairKey,cachedFx,convertFx,dialStep,fetchFx} from "./currencyCalculator.js";
const codes=currencyCodes();
const name=code=>{try{return new Intl.DisplayNames(["en"],{type:"currency"}).of(code)}catch{return code}};
const format=(n,c)=>{if(n==null)return "—";try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:c,currencyDisplay:"narrowSymbol"}).format(n)}catch{return n.toLocaleString("en-GB")+" "+c}};
export default function CurrencyCalculator({palette:p,zone}){
 const [prefs,setPrefs]=useState(()=>readFx(localStorage)),[open,setOpen]=useState(false),[localFirst,setLocalFirst]=useState(true),[amount,setAmount]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const lock=useRef(false),live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 const base=prefs.base,target=prefs.target||currencyForZone(zone)||currencyForZone(Intl.DateTimeFormat().resolvedOptions().timeZone)||"EUR",rate=cachedFx(prefs.rates,base,target),from=localFirst?target:base,to=localFirst?base:target,step=dialStep(from);
 const n=amount===""?step*10:Number(amount),value=convertFx(n,rate?.rate,localFirst);
 const update=patch=>setPrefs(old=>{const next={...old,...patch};try{writeFx(localStorage,next)}catch{}return next});
 const refresh=async()=>{if(lock.current||base===target)return;lock.current=true;setBusy(true);setError("");try{const found=await fetchFx(base,target);if(live.current)setPrefs(old=>{const next={...old,rates:{...old.rates,[pairKey(base,target)]:found}};try{writeFx(localStorage,next)}catch{}return next})}catch(e){if(live.current)setError(e.message||"Rate lookup failed. Cached rate retained.")}finally{lock.current=false;if(live.current)setBusy(false)}};
 const change=fn=>{setError("");setAmount("");fn()};
 const max=Math.max(step*100,Math.ceil((Number.isFinite(n)?n:0)/step/100)*step*100);
 const button={border:"1px solid "+p.grid,borderRadius:8,padding:"6px 9px",color:p.text,background:p.surface,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:4};
 const select=(label,code,fn)=><label style={{display:"grid",gap:3,minWidth:0}}><small style={{color:p.muted}}>{label}</small><select aria-label={label} value={code} style={{...button,width:"100%",display:"block",minWidth:0}} onChange={e=>change(()=>fn(e.target.value))}>{codes.map(c=><option key={c} value={c}>{c} · {name(c)}</option>)}</select></label>;
 return <section aria-label="Travel currency calculator" style={{margin:"0 10px 8px",border:"1px solid "+p.grid,borderRadius:10,background:p.surface,color:p.text,overflow:"hidden"}}>
 <div style={{display:"flex",alignItems:"center",gap:5,padding:6}}><button type="button" style={{...button,flex:1,border:0,justifyContent:"flex-start",minWidth:0}} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Calculator size={17}/><strong>{base} ↔ {target}</strong>{rate&&base!==target&&<small style={{color:p.muted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{format(1,base)} = {format(rate.rate,target)}</small>}<span style={{marginLeft:"auto"}}>{open?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</span></button><button type="button" style={button} title="Refresh exchange rate" aria-label="Refresh exchange rate" disabled={busy||base===target} onClick={()=>{setOpen(true);refresh()}}><RefreshCw size={15}/></button></div>
 {open&&<div style={{display:"grid",gap:10,padding:10,borderTop:"1px solid "+p.grid}}>
 <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:8}}>{select("Home currency",base,c=>update({base:c}))}{select("Local currency",target,c=>update({target:c}))}</div>
 {prefs.target&&<button type="button" style={{...button,fontSize:11,justifySelf:"end"}} onClick={()=>change(()=>update({target:null}))}>Use travel/device currency suggestion</button>}
 <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) 36px minmax(0,1fr)",alignItems:"center",gap:5}}>
 <label style={{minWidth:0}}><small style={{color:p.muted}}>{from}</small><input type="number" min="0" inputMode="decimal" aria-label={"Amount in "+from} value={amount===""?n:amount} onChange={e=>setAmount(e.target.value)} style={{width:"100%",boxSizing:"border-box",fontSize:21,color:p.text,background:p.frame,border:"1px solid "+p.grid,borderRadius:8,padding:6}}/></label>
 <button type="button" style={button} aria-label="Reverse conversion" onClick={()=>{setLocalFirst(v=>!v);setAmount(value===null?"":String(Number(value.toFixed(2))))}}><ArrowLeftRight size={16}/></button>
 <div style={{minWidth:0,textAlign:"right"}}><small style={{color:p.muted}}>{to}</small><strong style={{display:"block",fontSize:22,overflowWrap:"anywhere",color:p.accent}}>{format(value,to)}</strong></div></div>
 <div style={{display:"flex",alignItems:"center",gap:6}}><button type="button" aria-label="Decrease amount" style={button} onClick={()=>setAmount(String(Math.max(0,n-step)))}>−</button><input aria-label="Amount dial" type="range" min="0" max={max} step={step} value={Math.min(max,Math.max(0,Number.isFinite(n)?n:0))} onChange={e=>setAmount(e.target.value)} style={{width:"100%",minWidth:0,accentColor:p.accent}}/><button type="button" aria-label="Increase amount" style={button} onClick={()=>setAmount(String(n+step))}>+</button></div>
 <div style={{display:"flex",flexWrap:"wrap",gap:5}}>{[1,5,10,20,50].map(k=><button type="button" key={k} style={{...button,fontSize:11}} onClick={()=>setAmount(String(k*step))}>{format(k*step,from)}</button>)}</div>
 <small style={{color:p.muted}}>{busy?"Checking latest available rate…":rate?.date?"Frankfurter · reference rate dated "+rate.date+" · cached offline":base===target?"Same currency": "Tap refresh to download the exchange rate."} {rate?.date&&"Card, cash and bank rates may differ."}</small>
 {error&&<small role="alert" style={{color:p.text}}>{error}{rate?" Cached rate retained.":""}</small>}
 </div>}
 </section>;
}
