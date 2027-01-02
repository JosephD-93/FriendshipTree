import React,{useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {X,CarFront,ReceiptText} from "lucide-react";
import {designVariables} from "./appearance.js";
import {currencyCodes} from "./currencyCalculator.js";
import {readExpenses,EXPENSE_EVENT} from "./tripExpenses.js";
import {readGrabReceipts,GRAB_EVENT} from "./grabReceipts.js";
import {readDailyCurrencies,saveDailyCurrency,clearDailyCurrency,spendingCurrency,spendingSymbol,DAILY_CURRENCY_EVENT} from "./dailySpendingCurrency.js";
import TripExpenses from "./TripExpenses.jsx";
import GrabReceiptImport from "./GrabReceiptImport.jsx";
import "./DailySpending.css";
export function useDailySpendingCurrency({day,today,zone,deviceZone}){
 const [data,setData]=useState(()=>({book:readDailyCurrencies(),rows:readExpenses(),grab:readGrabReceipts()}));
 const [error,setError]=useState("");
 useEffect(()=>{const refresh=()=>setData({book:readDailyCurrencies(),rows:readExpenses(),grab:readGrabReceipts()});refresh();for(const e of [EXPENSE_EVENT,GRAB_EVENT,DAILY_CURRENCY_EVENT,"storage","focus"])window.addEventListener(e,refresh);return()=>{for(const e of [EXPENSE_EVENT,GRAB_EVENT,DAILY_CURRENCY_EVENT,"storage","focus"])window.removeEventListener(e,refresh)}},[]);
 const value=spendingCurrency({day,today,zone,deviceZone,...data});
 useEffect(()=>{if(day>today||!["observed","history"].includes(value.source))return;try{saveDailyCurrency(day,value.code,value.source);setError("")}catch{setError("Could not save this day's currency on this device.")}},[day,today,value.code,value.source]);
 const choose=code=>{try{saveDailyCurrency(day,code);setError("")}catch{setError("Could not save this day's currency.")}};
 const reset=()=>{try{clearDailyCurrency(day);setError("")}catch{setError("Could not reset this day's currency.")}};
 return {...value,choose,reset,error,expenseRows:data.rows,grabRows:data.grab};
}
export function SpendingButton({currency,onClick,active=false}){const symbol=spendingSymbol(currency);return <button className="ft-daily-spending-square" type="button" aria-label={"Open spending ("+currency+")"} title={"Spending · "+currency} aria-expanded={active} onClick={onClick}><span aria-hidden="true" className={symbol.length>2?"long":""}>{symbol}</span></button>}
export default function DailySpending({day,palette:p,currency,zone,tab,recordId,onTab,onClose}){
 useEffect(()=>{const close=e=>{if(e.key==="Escape")onClose()};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[onClose]);
 return createPortal(<div className="ft-daily-actions-overlay" style={designVariables(p)} onClick={onClose}><section className="ft-daily-actions ft-daily-spending-dialog" role="dialog" aria-modal="true" aria-label="Daily spending and rides" style={designVariables(p)} onClick={e=>e.stopPropagation()}><header className="ft-daily-actions-head"><strong><span className="ft-spending-header-symbol">{spendingSymbol(currency.code)}</span> Spending</strong><button type="button" aria-label="Close spending" onClick={onClose}><X size={20}/></button></header><small className="ft-spending-date">{new Date(day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</small><nav className="ft-spending-tabs" aria-label="Spending pages"><button type="button" aria-pressed={tab==="spending"} onClick={()=>onTab("spending")}><ReceiptText size={17}/> Spending</button><button type="button" aria-pressed={tab==="grab"} onClick={()=>onTab("grab")}><CarFront size={17}/> Grab rides</button></nav><div className="ft-spending-body"><div className="ft-spending-currency"><label>Day currency<select aria-label="Day currency" value={currency.code} onChange={e=>currency.choose(e.target.value)}>{currencyCodes().map(c=><option key={c} value={c}>{spendingSymbol(c)} · {c}</option>)}</select></label>{currency.source==="manual"?<button type="button" onClick={currency.reset}>Use automatic</button>:<small>{currency.source==="fallback"?"Home default · change if needed":"Saved from travel or payment evidence"}</small>}</div>{currency.error&&<small role="alert">{currency.error}</small>}{tab==="grab"?<GrabReceiptImport key={day} day={day} zone={zone} embedded/>:<TripExpenses key={day+":"+(recordId||"")} focusExpense={recordId} start={day} zone={zone} dayCurrency={currency.code} embedded/>}</div></section></div>,document.body)
}
