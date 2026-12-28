import React,{useState,useEffect,useRef} from "react";
import {RefreshCw,ChevronDown,ChevronUp,LocateFixed} from "lucide-react";
import {readFx,writeFx,currencyForZone,currencyCodes,pairKey,cachedFx,convertFx,dialStep,fetchFx,wheelPlaces,wheelDigit,spinCurrency,currencyDecimals,displayCurrency,fxFreshness} from "./currencyCalculator.js";
const codes=currencyCodes();
const name=code=>{try{return new Intl.DisplayNames(["en"],{type:"currency"}).of(code)}catch{return code}};
const flag=code=>{const region=code==="EUR"?"EU":code.startsWith("X")?"":code.slice(0,2);return region?String.fromCodePoint(...[...region].map(c=>127397+c.charCodeAt(0))):""};
const symbol=code=>{try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:code,currencyDisplay:"narrowSymbol"}).formatToParts(0).find(x=>x.type==="currency")?.value||code}catch{return code}};
const format=(n,c)=>{if(n==null)return "—";try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:c,currencyDisplay:"narrowSymbol"}).format(n)}catch{return n.toLocaleString("en-GB")+" "+c}};
function DigitWheel({digit,place,code,onSpin,p,active,missing}){
 const drag=useRef(null),node=useRef(null),callback=useRef(onSpin);callback.current=onSpin;
 useEffect(()=>{const el=node.current;const wheel=e=>{e.preventDefault();if(e.deltaY)callback.current(e.deltaY<0?1:-1)};el.addEventListener("wheel",wheel,{passive:false});return()=>el.removeEventListener("wheel",wheel)},[]);
 const move=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const steps=Math.trunc((d.y-e.clientY)/14);if(steps){d.moved=true;d.y-=steps*14;onSpin(steps)}};
 const end=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;if(!d.moved){const r=e.currentTarget.getBoundingClientRect();onSpin(e.clientY<r.top+r.height/2?1:-1)}};
 return <button ref={node} type="button" role="spinbutton" aria-label={code+" digit "+(place>=0?"10 to power "+place:"decimal place "+(-place))} aria-valuemin={0} aria-valuemax={9} aria-valuenow={digit} aria-valuetext={missing?"No rate; edit to enter amount":String(digit)}
 onPointerDown={e=>{if(e.button!==0)return;drag.current={id:e.pointerId,y:e.clientY,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={move} onPointerUp={end} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
 onKeyDown={e=>{if(["ArrowUp","ArrowDown","Enter"," "].includes(e.key)){e.preventDefault();onSpin(e.key==="ArrowDown"?-1:1)}}} onClick={e=>{if(e.detail===0)onSpin(1)}}
 style={{flex:"1 0 18px",maxWidth:32,minWidth:18,height:38,display:"grid",placeItems:"center",padding:0,borderRadius:5,border:"1px solid "+p.grid,background:p.frame,color:p.text,touchAction:"none",userSelect:"none",fontVariantNumeric:"tabular-nums",cursor:"ns-resize"}}>
 <strong style={{fontSize:20,lineHeight:"24px",color:active?p.text:p.accent}}>{missing?"–":digit}</strong>
 </button>
}
export default function CurrencyCalculator({palette:p,zone}){
 const [prefs,setPrefs]=useState(()=>readFx(localStorage)),[open,setOpen]=useState(false),[entry,setEntry]=useState({side:"local",amount:null}),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [exact,setExact]=useState(false),[clock,setClock]=useState(Date.now);
 const lock=useRef(false),live=useRef(true);
 useEffect(()=>{const tick=()=>setClock(Date.now());const timer=setInterval(tick,60000);window.addEventListener("focus",tick);return()=>{clearInterval(timer);window.removeEventListener("focus",tick)}},[]);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 const base=prefs.base,target=prefs.target||currencyForZone(zone)||currencyForZone(Intl.DateTimeFormat().resolvedOptions().timeZone)||"EUR",rate=cachedFx(prefs.rates,base,target);
 const amountFor=(state,side)=>{const n=state.amount??dialStep(state.side==="local"?target:base)*10;return state.side===side?n:convertFx(n,rate?.rate,state.side==="local")};
 const update=patch=>{setError("");setEntry({side:"local",amount:null});setPrefs(old=>{const next={...old,...patch};try{writeFx(localStorage,next)}catch{}return next})};
 const refresh=async()=>{if(lock.current||base===target)return;lock.current=true;setBusy(true);setError("");try{const found=await fetchFx(base,target);if(live.current)setClock(Date.now());if(live.current)setPrefs(old=>{const next={...old,rates:{...old.rates,[pairKey(base,target)]:found}};try{writeFx(localStorage,next)}catch{}return next})}catch(e){if(live.current)setError(e.message||"Rate lookup failed. Cached rate retained.")}finally{lock.current=false;if(live.current)setBusy(false)}};
 const button={border:"1px solid "+p.grid,borderRadius:7,padding:"4px 6px",color:p.text,background:p.surface,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:4};
 const freshness=fxFreshness(rate,clock),same=base===target;
 const color=same?p.muted:({green:"#36b96f",amber:"#e6ab37",red:"#e05b57"})[freshness];
 const status=same?"Same currency; no refresh needed":!rate?"No rate downloaded":freshness==="green"?"Updated within 24 hours":freshness==="amber"?"Updated within 7 days":"Rate older than 7 days";
 const selector=(side,code)=><select aria-label={side==="local"?"Local currency":"Home currency"} title={name(code)} value={code} style={{...button,border:0,minWidth:0,fontSize:12,padding:"2px 1px"}} onChange={e=>{update(side==="local"?{target:e.target.value}:{base:e.target.value});setOpen(true)}}>{codes.map(c=><option key={c} value={c}>{flag(c)} {c}</option>)}</select>;
 const bank=(side,code)=>{
 const amount=amountFor(entry,side),active=entry.side===side,shown=displayCurrency(amount,code,active||exact),places=wheelPlaces(code,shown.amount).filter(place=>place>=-shown.decimals),tooLarge=shown.amount!=null&&shown.amount>=1e12;
 return <div style={{display:"flex",alignItems:"center",gap:4,minWidth:0}}>
 <div style={{flex:1,minWidth:0,overflowX:"auto",display:"flex"}}><div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:2,minWidth:"min-content",marginLeft:"auto"}}>
 <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:2,marginRight:3,flexShrink:0}}>{shown.approximate&&<span title={"Rounded for display; exact conversion "+format(amount,code)} aria-label="Approximately" style={{color:p.muted}}>≈</span>}<strong>{symbol(code)}</strong></div>
 {tooLarge?<strong>{shown.amount.toLocaleString("en-GB",{minimumFractionDigits:shown.decimals,maximumFractionDigits:shown.decimals})}</strong>:places.map(place=><React.Fragment key={place}>{place===-1&&<span aria-hidden>.</span>}{place>=0&&place!==places[0]&&(place+1)%3===0&&<span aria-hidden style={{fontSize:9,color:p.muted}}>,</span>}<DigitWheel digit={wheelDigit(shown.amount,code,place)} place={place} code={code} missing={amount==null} active={active} p={p} onSpin={delta=>setEntry(old=>{const initial=displayCurrency(amountFor(old,side),code,old.side===side||exact).amount??0;return {side,amount:spinCurrency(initial,code,place,delta)}})}/></React.Fragment>)}
 </div></div></div>};
 return <section aria-label="Travel currency calculator" style={{margin:"0 10px 8px",border:"1px solid "+p.grid,borderRadius:10,background:p.surface,color:p.text,overflow:"hidden"}}>
 <div style={{display:"flex",alignItems:"center",gap:4,padding:5}}>
 <button type="button" style={{...button,border:0,width:30,height:30,flexShrink:0}} title={status+" · Tap to refresh"} aria-label={"Refresh exchange rate · "+status} disabled={busy||same} onClick={()=>refresh()}>{busy?<RefreshCw size={15} color={color}/>:<span aria-hidden style={{width:13,height:13,borderRadius:"50%",background:color,boxShadow:"0 0 6px "+color}}/>}</button>
 {selector("local",target)}<span aria-hidden>↔</span>{selector("home",base)}
 <button type="button" aria-label={open?"Collapse calculator":"Expand calculator"} aria-expanded={open} style={{...button,marginLeft:"auto",border:0}} onClick={()=>setOpen(v=>!v)}>{open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
 </div>
 {open&&<div style={{display:"grid",gap:4,padding:"5px 6px",borderTop:"1px solid "+p.grid}}>
 {bank("local",target)}{bank("home",base)}
 <div style={{display:"flex",alignItems:"center",gap:4}}><small style={{color:p.muted,flex:1,fontSize:10}}>{busy?"Checking rate…":rate?.date?"Rate: "+rate.date+" · Frankfurter":same?"Same currency":"Tap the light to download rate."}</small><button type="button" aria-pressed={exact} aria-label="Exact conversion display" title="Toggle approximate / exact display" style={{...button,fontSize:11,border:0,color:exact?p.accent:p.muted}} onClick={()=>setExact(v=>!v)}>{exact?"Exact":"≈ Auto"}</button>{prefs.target&&<button type="button" aria-label="Use travel/device currency" title="Use travel/device currency" style={button} onClick={()=>update({target:null})}><LocateFixed size={14}/></button>}</div>
 {error&&<small role="alert" style={{color:p.text}}>{error}{rate?" Cached rate retained.":""}</small>}
 </div>}
 </section>;
}
