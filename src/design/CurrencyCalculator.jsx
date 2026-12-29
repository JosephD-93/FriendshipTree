import {confirmNetworkDownload,syncCurrencyWidget,automaticNetworkAllowed,travelNetwork} from "./travelNetwork.js";
import React,{useState,useEffect,useRef} from "react";
import {RefreshCw,ChevronDown,ChevronUp,LocateFixed,Settings} from "lucide-react";
import {readFx,writeFx,currencyForZone,currencyCodes,pairKey,cachedFx,convertFx,dialStep,fetchFx,wheelPlaces,wheelDigit,spinCurrency,currencyDecimals,displayCurrency,fxFreshness,normaliseFxDisplay,preferredCurrencyDisplay,fxCurrencyColour,mutedCurrencyDigit,compactFxExample,validateRate} from "./currencyCalculator.js";
import {zonedParts} from "./travelTimeModel.js";
const codes=currencyCodes();
const name=code=>{try{return new Intl.DisplayNames(["en"],{type:"currency"}).of(code)}catch{return code}};
const flag=code=>{const region=code==="EUR"?"EU":code.startsWith("X")?"":code.slice(0,2);return region?String.fromCodePoint(...[...region].map(c=>127397+c.charCodeAt(0))):""};
const symbol=code=>{try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:code,currencyDisplay:"narrowSymbol"}).formatToParts(0).find(x=>x.type==="currency")?.value||code}catch{return code}};
const preview=(n,c,settings)=>{const v=preferredCurrencyDisplay(n,c,settings);return (v.approximate?"≈ ":"")+new Intl.NumberFormat("en-GB",{style:"currency",currency:c,currencyDisplay:"narrowSymbol",minimumFractionDigits:v.decimals,maximumFractionDigits:v.decimals}).format(v.amount)};
const format=(n,c)=>{if(n==null)return "—";try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:c,currencyDisplay:"narrowSymbol"}).format(n)}catch{return n.toLocaleString("en-GB")+" "+c}};
function DigitWheel({digit,place,code,onSpin,p,active,missing,ink}){
 const drag=useRef(null),node=useRef(null),callback=useRef(onSpin);callback.current=onSpin;
 useEffect(()=>{const el=node.current;const wheel=e=>{e.preventDefault();if(e.deltaY)callback.current(e.deltaY<0?1:-1)};el.addEventListener("wheel",wheel,{passive:false});return()=>el.removeEventListener("wheel",wheel)},[]);
 const move=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const steps=Math.trunc((d.y-e.clientY)/14);if(steps){d.moved=true;d.y-=steps*14;onSpin(steps)}};
 const end=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;if(!d.moved){const r=e.currentTarget.getBoundingClientRect();onSpin(e.clientY<r.top+r.height/2?1:-1)}};
 return <button ref={node} type="button" role="spinbutton" aria-label={code+" digit "+(place>=0?"10 to power "+place:"decimal place "+(-place))} aria-valuemin={0} aria-valuemax={9} aria-valuenow={digit} aria-valuetext={missing?"No rate; edit to enter amount":String(digit)}
 onPointerDown={e=>{if(e.button!==0)return;drag.current={id:e.pointerId,y:e.clientY,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={move} onPointerUp={end} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
 onKeyDown={e=>{if(["ArrowUp","ArrowDown","Enter"," "].includes(e.key)){e.preventDefault();onSpin(e.key==="ArrowDown"?-1:1)}}} onClick={e=>{if(e.detail===0)onSpin(1)}}
 style={{flex:"1 0 18px",maxWidth:32,minWidth:18,height:38,display:"grid",placeItems:"center",padding:0,borderRadius:5,border:"1px solid "+p.grid,background:p.frame,color:p.text,touchAction:"none",userSelect:"none",fontVariantNumeric:"tabular-nums",cursor:"ns-resize"}}>
 <strong style={{fontSize:20,lineHeight:"24px",color:ink}}>{missing?"–":digit}</strong>
 </button>
}
export default function CurrencyCalculator({palette:p,zone}){
 const [prefs,setPrefs]=useState(()=>readFx(localStorage)),[open,setOpen]=useState(false),[entry,setEntry]=useState({side:"local",amount:null}),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [settingsOpen,setSettingsOpen]=useState(false),[clock,setClock]=useState(Date.now);
 const [widgetTheme,setWidgetTheme]=useState(()=>localStorage.getItem("ft_widget_theme_mode")==="wallpaper"?"wallpaper":"app");
 useEffect(()=>{const changed=()=>setWidgetTheme(localStorage.getItem("ft_widget_theme_mode")==="wallpaper"?"wallpaper":"app");window.addEventListener("ft-widget-theme-changed",changed);return()=>window.removeEventListener("ft-widget-theme-changed",changed)},[]);
 const lock=useRef(false),live=useRef(true),attempted=useRef(new Set());
 useEffect(()=>{const tick=()=>setClock(Date.now());const timer=setInterval(tick,60000);window.addEventListener("focus",tick);return()=>{clearInterval(timer);window.removeEventListener("focus",tick)}},[]);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 const base=prefs.base,target=prefs.target||currencyForZone(zone)||currencyForZone(Intl.DateTimeFormat().resolvedOptions().timeZone)||"EUR",rate=cachedFx(prefs.rates,base,target);
 const amountFor=(state,side)=>{const n=state.amount??dialStep(state.side==="local"?target:base)*10;return state.side===side?n:convertFx(n,rate?.rate,state.side==="local")};
 const update=patch=>{setError("");setEntry({side:"local",amount:null});setPrefs(old=>{const next={...old,...patch};try{writeFx(localStorage,next)}catch{}return next})};
 const refresh=async(automatic=false)=>{if(lock.current||base===target)return;if(automatic?!await automaticNetworkAllowed():!await confirmNetworkDownload("Refresh currency exchange rate","api.frankfurter.dev"))return;lock.current=true;setBusy(true);setError("");try{const found=await fetchFx(base,target);if(live.current)setClock(Date.now());if(live.current)setPrefs(old=>{const next={...old,rates:{...old.rates,[pairKey(base,target)]:found}};try{writeFx(localStorage,next)}catch{}return next})}catch(e){if(live.current)setError(e.message||"Rate lookup failed. Cached rate retained.")}finally{lock.current=false;if(live.current)setBusy(false)}};
 useEffect(()=>{let active=true;(async()=>{try{const raw=await travelNetwork.currencyWidgetRate();if(active&&raw?.base===base&&raw?.quote===target&&raw.updated>0){const found=validateRate(raw,base,target,raw.updated);setPrefs(old=>{const existing=cachedFx(old.rates,base,target);if(existing?.updated>=found.updated)return old;const next={...old,rates:{...old.rates,[pairKey(base,target)]:found}};writeFx(localStorage,next);return next;});return;}}catch{}if(!active||rate||base===target)return;const key=pairKey(base,target);if(attempted.current.has(key)||!await automaticNetworkAllowed()||!active)return;attempted.current.add(key);await refresh(true);})();return()=>{active=false}},[base,target,rate?.updated,Math.floor(clock/60000)]);
 const button={border:"1px solid "+p.grid,borderRadius:7,padding:"4px 6px",color:p.text,background:p.surface,display:"inline-flex",alignItems:"center",justifyContent:"center",gap:4};
 const display=normaliseFxDisplay(prefs.display);
 const saveDisplay=patch=>setPrefs(old=>{const next={...old,display:normaliseFxDisplay({...normaliseFxDisplay(old.display),...patch})};try{writeFx(localStorage,next)}catch{}return next});
 const saveCode=(code,patch)=>saveDisplay({byCode:{...display.byCode,[code]:{...display.byCode[code],...patch}}});
 const currentZone=zone||Intl.DateTimeFormat().resolvedOptions().timeZone;
 const zoneInk=z=>{try{return zonedParts(clock,z).colour}catch{return p.accent}};
 const inkFor=(side,code)=>fxCurrencyColour(code,side,display,{theme:p.accent,timezone:zoneInk(side==="home"?"Europe/London":currentZone)});
 const homeInk=inkFor("home",base),localInk=inkFor("local",target),nativeRate=rate?.rate??0,nativeUpdated=rate?.updated??0,nativeDate=rate?.date??"";
 useEffect(()=>{if(zone&&zone!==Intl.DateTimeFormat().resolvedOptions().timeZone)return;syncCurrencyWidget({base,target,rate:String(nativeRate),updated:nativeUpdated,date:nativeDate,homeInk,localInk});},[base,target,nativeRate,nativeUpdated,nativeDate,homeInk,localInk,zone]);
 const freshness=fxFreshness(rate,clock),same=base===target;
 const color=same?p.muted:({green:"#36b96f",amber:"#e6ab37",red:"#e05b57"})[freshness];
 const status=same?"Same currency; no refresh needed":!rate?"No rate downloaded":freshness==="green"?"Updated within 24 hours":freshness==="amber"?"Updated within 7 days":"Rate older than 7 days";
 const sample=compactFxExample(rate?.rate),compactMoney=(amount,code)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:code,currencyDisplay:"narrowSymbol",minimumFractionDigits:0,maximumFractionDigits:currencyDecimals(code)}).format(amount);
 const selector=(side,code)=><select aria-label={side==="local"?"Local currency":"Home currency"} title={name(code)} value={code} style={{...button,border:0,minWidth:0,fontSize:12,padding:"2px 1px"}} onChange={e=>{update(side==="local"?{target:e.target.value}:{base:e.target.value});setOpen(true)}}>{codes.map(c=><option key={c} value={c}>{flag(c)} {c}</option>)}</select>;
 const bank=(side,code)=>{
 const amount=amountFor(entry,side),active=entry.side===side,shown=preferredCurrencyDisplay(amount,code,display,active),places=wheelPlaces(code,shown.amount).filter(place=>place>=-shown.decimals),tooLarge=shown.amount!=null&&shown.amount>=1e12;
 return <div style={{display:"flex",alignItems:"center",gap:4,minWidth:0}}>
 <div style={{flex:1,minWidth:0,overflowX:"auto",display:"flex"}}><div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:2,minWidth:"min-content",marginLeft:"auto"}}>
 <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:2,marginRight:3,flexShrink:0}}>{shown.approximate&&<span title={"Rounded for display; exact conversion "+format(amount,code)} aria-label="Approximately" style={{color:p.muted}}>≈</span>}<strong style={{color:inkFor(side,code)}}>{symbol(code)}</strong></div>
 {tooLarge?<strong>{shown.amount.toLocaleString("en-GB",{minimumFractionDigits:shown.decimals,maximumFractionDigits:shown.decimals})}</strong>:places.map(place=><React.Fragment key={place}>{place===-1&&<span aria-hidden style={{color:p.muted}}>.</span>}{place>=0&&place!==places[0]&&(place+1)%3===0&&<span aria-hidden style={{fontSize:9,color:p.muted}}>,</span>}<DigitWheel digit={wheelDigit(shown.amount,code,place)} place={place} code={code} missing={amount==null} active={active} p={p} ink={mutedCurrencyDigit(shown.amount,place)?p.muted:inkFor(side,code)} onSpin={delta=>setEntry(old=>{const initial=preferredCurrencyDisplay(amountFor(old,side),code,display,old.side===side).amount??0;return {side,amount:spinCurrency(initial,code,place,delta)}})}/></React.Fragment>)}
 </div></div></div>};
 if(!open)return <button type="button" aria-label="Expand currency calculator" aria-expanded={false} title={status} onClick={()=>setOpen(true)} style={{...button,flex:"1 1 0",minWidth:0,margin:0,padding:"4px 5px",borderRadius:10,background:p.surface,flexDirection:"column",justifyContent:"center",gap:1,fontWeight:700,fontSize:"clamp(10px,3.2vw,14px)",lineHeight:1.2}}>{sample?<><span style={{color:localInk,whiteSpace:"nowrap"}}>{compactMoney(sample.local,target)}</span><span style={{color:homeInk,whiteSpace:"nowrap"}}>{same?"=":"≈"} {compactMoney(sample.home,base)}</span></>:<><span style={{color:localInk}}>{target} ↔ {base}</span><small style={{color:p.muted,fontSize:10}}>No rate</small></>}</button>;
 return <section aria-label="Travel currency calculator" style={{margin:0,flex:"1 0 100%",minWidth:0,boxSizing:"border-box",border:"1px solid "+p.grid,borderRadius:10,background:p.surface,color:p.text,overflow:"hidden"}}>
 <div style={{display:"flex",alignItems:"center",gap:4,padding:5}}>
 <button type="button" style={{...button,border:0,width:30,height:30,flexShrink:0}} title={status+" · Tap to refresh"} aria-label={"Refresh exchange rate · "+status} disabled={busy||same} onClick={()=>refresh(false)}>{busy?<RefreshCw size={15} color={color}/>:<span aria-hidden style={{width:13,height:13,borderRadius:"50%",background:color,boxShadow:"0 0 6px "+color}}/>}</button>
 <><button type="button" aria-label="Currency conversion" aria-expanded={open} onClick={()=>setOpen(false)} style={{...button,border:0,fontWeight:700,fontSize:12,minWidth:0}}>Currency</button>{selector("local",target)}<span aria-hidden>↔</span>{selector("home",base)}</>
 <button type="button" aria-label="Currency calculator settings" aria-expanded={settingsOpen} style={{...button,marginLeft:"auto",border:0}} onClick={()=>{setSettingsOpen(v=>!v);setOpen(true)}}><Settings size={16}/></button>
 <button type="button" aria-label={open?"Collapse calculator":"Expand calculator"} aria-expanded={open} style={{...button,border:0}} onClick={()=>setOpen(v=>!v)}>{open?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
 </div>
 {open&&<div style={{display:"grid",gap:4,padding:"5px 6px",borderTop:"1px solid "+p.grid}}>
 {bank("local",target)}{bank("home",base)}
 <div style={{display:"flex",alignItems:"center",gap:4}}><small style={{color:p.muted,flex:1,fontSize:10}}>{busy?"Checking rate…":rate?.date?"Rate: "+rate.date+" · Frankfurter":same?"Same currency":"Tap the light to download rate."}</small>{prefs.target&&<button type="button" aria-label="Use travel/device currency" title="Use travel/device currency" style={button} onClick={()=>update({target:null})}><LocateFixed size={14}/></button>}</div>
 {settingsOpen&&<div style={{display:"grid",gap:7,padding:7,borderTop:"1px solid "+p.grid}}><label>Home widget theme <select value={widgetTheme} onChange={e=>{setWidgetTheme(e.target.value);localStorage.setItem("ft_widget_theme_mode",e.target.value);window.dispatchEvent(new Event("ft-widget-theme-changed"));}} style={button}><option value="app">Match FriendshipTree</option><option value="wallpaper">Match phone colours</option></select></label>
 <small style={{color:p.muted}}>Home-screen widget: tap a digit to change its place value. Use the +/− button to choose increase or decrease. Tap the coloured dot to refresh the exchange rate. The reset arrow clears both amounts; the keyboard button lets you enter either currency directly. The Travel Stack widget switches between currency and data using its page button.</small>
 <strong>Rounding</strong><div style={{display:"flex",flexWrap:"wrap",gap:4}}>{["exact","fine","balanced","coarse"].map(mode=><button key={mode} type="button" aria-pressed={display.rounding===mode} style={{...button,color:display.rounding===mode?p.accent:p.text}} onClick={()=>saveDisplay({rounding:mode})}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}</div>
 <small style={{color:p.muted}}>Only the converted row is rounded. Choose example precision separately for each currency.</small>
 {Array.from(new Set([target,base])).map(code=>{const side=code===base?"home":"local",cfg=display.byCode[code]||{},high=["VND","IDR","KHR","LAK","IRR","UZS"].includes(code),examples=high?[12345,123456,1234567]:currencyDecimals(code)===0?[123,1234,12345]:[12.37,128.76,1287.65];return <div key={code} style={{display:"grid",gap:4,borderTop:"1px solid "+p.grid,paddingTop:5}}>
 <strong style={{color:inkFor(side,code)}}>{flag(code)} {code}</strong>
 {examples.map((n,i)=>{const band=["small","medium","large"][i];return <label key={band} style={{display:"flex",alignItems:"center",gap:4,fontSize:12}}><span style={{flex:1}}>{format(n,code)} → {preview(n,code,display)}</span><select aria-label={code+" "+band+" rounding"} style={button} value={cfg.steps?.[band]??"auto"} onChange={e=>{const steps={...cfg.steps};if(e.target.value==="auto")delete steps[band];else steps[band]=Number(e.target.value);saveCode(code,{steps})}}><option value="auto">Auto</option><option value="0">Exact</option>{[0.01,0.1,1,5,10,50,100,500,1000,5000,10000,50000,100000,1000000].filter(step=>step>=10**(-currencyDecimals(code))&&step<=n/2).map(step=><option key={step} value={step}>Nearest {step.toLocaleString("en-GB")}</option>)}</select></label>})}
 <label style={{display:"flex",gap:4,alignItems:"center"}}><small style={{flex:1}}>Colour</small><select aria-label={code+" colour mode"} style={button} value={cfg.mode||(side==="home"?"theme":"timezone")} onChange={e=>saveCode(code,{mode:e.target.value})}><option value="theme">Theme</option><option value="timezone">Time zone</option><option value="country">Country</option><option value="custom">Custom</option></select>{cfg.mode==="custom"&&<input type="color" aria-label={code+" custom colour"} value={cfg.colour||"#43bfa5"} onChange={e=>saveCode(code,{colour:e.target.value})}/>}</label>
 </div>})}
 </div>}
 {error&&<small role="alert" style={{color:p.text}}>{error}{rate?" Cached rate retained.":""}</small>}
 </div>}
 </section>;
}
