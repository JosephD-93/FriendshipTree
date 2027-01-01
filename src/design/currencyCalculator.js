// Local calculator; only currency codes are transmitted on explicit refresh.
export const FX_KEY="ft_currency_calculator_local_v1";
const validCode=c=>typeof c==="string"&&/^[A-Z]{3}$/.test(c);
const number=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+"T00:00:00Z"));
const fallback=["GBP","VND","USD","EUR","CNY","JPY","THB","SGD","MYR","IDR","KHR","LAK","AUD","NZD","CAD","INR","CHF","KRW","HKD","TWD","PHP","AED","ZAR","MXN","BRL","NOK","SEK","DKK","PLN","CZK","TRY","HUF","ISK","SAR"];
export function currencyCodes(){try{return [...new Set([...fallback,...Intl.supportedValuesOf("currency")])].sort()}catch{return fallback.slice().sort()}}
const zones={"Asia/Ho_Chi_Minh":"VND","Asia/Saigon":"VND","Asia/Bangkok":"THB","Asia/Shanghai":"CNY","Asia/Hong_Kong":"HKD","Asia/Singapore":"SGD","Asia/Kuala_Lumpur":"MYR","Asia/Tokyo":"JPY","Asia/Seoul":"KRW","Asia/Phnom_Penh":"KHR","Asia/Vientiane":"LAK","Asia/Jakarta":"IDR","Asia/Manila":"PHP","Asia/Taipei":"TWD","Asia/Kolkata":"INR","Asia/Calcutta":"INR","Asia/Dubai":"AED","Europe/London":"GBP","Europe/Paris":"EUR","Europe/Berlin":"EUR","Europe/Rome":"EUR","Europe/Madrid":"EUR","Europe/Lisbon":"EUR","Europe/Amsterdam":"EUR","Europe/Dublin":"EUR","Europe/Zurich":"CHF","America/New_York":"USD","America/Chicago":"USD","America/Los_Angeles":"USD","America/Toronto":"CAD","Australia/Sydney":"AUD","Pacific/Auckland":"NZD"};
export const currencyForZone=zone=>zones[zone]||null;
export const pairKey=(a,b)=>a+"/"+b;
export function validateRate(raw,base,quote,now=Date.now()){
 if(!validCode(base)||!validCode(quote)||raw?.base!==base||raw?.quote!==quote||!number(raw.rate)||!date(raw.date)||Date.parse(raw.date+"T00:00:00Z")>now+86400000)throw Error("Exchange rate unavailable or invalid.");
 return {base,quote,rate:raw.rate,date:raw.date,updated:now};
}
export function readFx(storage){try{const d=JSON.parse(storage.getItem(FX_KEY)||"{}");const rates={};for(const r of Object.values(d.rates||{})){try{if(!number(r.updated))continue;const v=validateRate(r,r.base,r.quote,r.updated);rates[pairKey(v.base,v.quote)]=v}catch{}}return {base:validCode(d.base)?d.base:"GBP",target:validCode(d.target)?d.target:null,third:validCode(d.third)?d.third:null,rates,display:normaliseFxDisplay(d.display)};}catch{return {base:"GBP",target:null,third:null,rates:{},display:normaliseFxDisplay()}}}
export function writeFx(storage,state){const rates=Object.fromEntries(Object.entries(state.rates).sort((a,b)=>b[1].updated-a[1].updated).slice(0,60));storage.setItem(FX_KEY,JSON.stringify({...state,rates}));}
export function cachedFx(rates,base,quote){if(base===quote)return {base,quote,rate:1,date:null,updated:null};const d=rates[pairKey(base,quote)];const inverse=rates[pairKey(quote,base)];return d&&(!inverse||d.updated>=inverse.updated)?d:inverse?{...inverse,base,quote,rate:1/inverse.rate}:null;}
export function convertFx(amount,rate,fromLocal=true){return typeof amount==="number"&&Number.isFinite(amount)&&amount>=0&&number(rate)?fromLocal?amount/rate:amount*rate:null}
export function dialStep(code){return ["VND","IDR","KHR","LAK"].includes(code)?10000:["JPY","KRW","HUF"].includes(code)?100:1;}
export async function fetchFx(base,quote,fetcher=fetch){
 if(!validCode(base)||!validCode(quote)||base===quote)throw Error("Choose two different currencies.");
 const r=await fetcher("https://api.frankfurter.dev/v2/rate/"+base.toLowerCase()+"/"+quote.toLowerCase(),{credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("Rate lookup unavailable ("+r.status+").");
 return validateRate(await r.json(),base,quote);
}

 // Digit wheels use the currency's minor units rather than a fixed decimal format.
export function currencyDecimals(code){try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:code}).resolvedOptions().maximumFractionDigits}catch{return 2}}
export function wheelPlaces(code,amount=0){
 const decimals=currencyDecimals(code),major=["VND","IDR","KHR","LAK","IRR","UZS"].includes(code)?9:["JPY","KRW","HUF","CLP","ISK","COP"].includes(code)?7:4;
 const whole=Number.isFinite(amount)&&amount>=0?Math.floor(amount):0;
 const count=Math.min(12,Math.max(major,String(whole).length));
 return Array.from({length:count+decimals},(_,i)=>count-i-1);
}
export function wheelUnits(amount,code){const scale=10**currencyDecimals(code);return Math.min(999999999999*scale+scale-1,Math.max(0,Math.round((Number.isFinite(amount)?amount:0)*scale)))}
export function wheelDigit(amount,code,place){const d=currencyDecimals(code);return Math.floor(wheelUnits(amount,code)/10**(place+d))%10}
export function spinCurrency(amount,code,place,delta){
 const decimals=currencyDecimals(code),scale=10**decimals,step=10**(place+decimals);
 if(!Number.isInteger(place)||place< -decimals||place>11||!Number.isInteger(delta))return wheelUnits(amount,code)/scale;
 return Math.max(0,Math.min(999999999999*scale+scale-1,wheelUnits(amount,code)+delta*step))/scale;
}

 // Approximate only the converted display; the edited amount and cached rate stay unchanged.
export function displayCurrency(amount,code,exact=false){
 const decimals=currencyDecimals(code);
 if(amount==null||!Number.isFinite(amount)||amount<0)return {amount:null,decimals,approximate:false};
 const highDenomination=["VND","IDR","KHR","LAK","IRR","UZS"].includes(code);
 const threshold=highDenomination?100000:decimals===0?1000:100;
 const step=!exact&&amount>=threshold?10**Math.max(0,Math.floor(Math.log10(amount))-2):10**(-decimals);
 const shown=Math.round(amount/step)*step;
 return {amount:Number(shown.toFixed(decimals)),decimals:step>=1?0:decimals,approximate:step>10**(-decimals)&&Math.abs(shown-amount)>1e-8};
}
export function fxFreshness(rate,now=Date.now()){
 if(!rate?.updated||!Number.isFinite(rate.updated))return "red";
 const age=Math.max(0,now-rate.updated),day=86400000;
 return age<day?"green":age<7*day?"amber":"red";
}

export function normaliseFxDisplay(raw){
 const modes=["exact","fine","balanced","coarse"],colourModes=["theme","timezone","country","custom"],byCode={};
 for(const [code,value] of Object.entries(raw?.byCode||{})){if(!validCode(code)||!value||typeof value!=="object")continue;
 const steps={};for(const band of ["small","medium","large"]){const step=value.steps?.[band];if(typeof step==="number"&&[0,0.01,0.1,1,5,10,50,100,500,1000,5000,10000,50000,100000,1000000].includes(step))steps[band]=step;}
 byCode[code]={steps,mode:colourModes.includes(value.mode)?value.mode:null,colour:/^#[0-9a-f]{6}$/i.test(value.colour||"")?value.colour:"#43bfa5"};
 }
 return {rounding:modes.includes(raw?.rounding)?raw.rounding:"balanced",byCode};
}
export function fxBand(amount,code){
 const high=["VND","IDR","KHR","LAK","IRR","UZS"].includes(code),threshold=high?100000:currencyDecimals(code)===0?1000:100;
 return amount<threshold?"small":amount<threshold*10?"medium":"large";
}
export function preferredCurrencyDisplay(amount,code,settings,active=false){
 const prefs=normaliseFxDisplay(settings),minor=currencyDecimals(code);
 if(active||prefs.rounding==="exact"||amount==null||!Number.isFinite(amount)||amount<0)return displayCurrency(amount,code,true);
 const override=prefs.byCode[code]?.steps?.[fxBand(amount,code)];
 if(override===0)return displayCurrency(amount,code,true);
 if(override===undefined&&prefs.rounding==="balanced")return displayCurrency(amount,code,false);
 const threshold=fxBand(amount,code)==="small";
 let step=override??(threshold?10**(-minor):10**Math.max(-minor,Math.floor(Math.log10(amount))-(prefs.rounding==="fine"?3:1)));
 step=Math.max(step,10**(-minor));if(amount>0&&amount<step/2)return displayCurrency(amount,code,true);
 const shown=Math.round(amount/step)*step;
 return {amount:Number(shown.toFixed(minor)),decimals:Math.min(minor,Math.max(0,Math.ceil(-Math.log10(step)))),approximate:step>10**(-minor)&&Math.abs(shown-amount)>1e-8};
}
const flagColours={GBP:"#2458a5",VND:"#e34c4c",CNY:"#e34c4c",JPY:"#e34c4c",EUR:"#4677d5",USD:"#4778bd",THB:"#5c72c0",IDR:"#df5353",KRW:"#e34c4c",AUD:"#4778bd",SGD:"#e34c4c",MYR:"#e34c4c",KHR:"#4778bd",LAK:"#e34c4c",INR:"#ed9a42"};
export function fxCurrencyColour(code,side,settings,{theme,timezone}){
 const config=normaliseFxDisplay(settings).byCode[code],mode=config?.mode||(side==="home"?"theme":"timezone");
 return mode==="custom"?config.colour:mode==="country"?flagColours[code]||theme:mode==="timezone"?timezone||theme:theme;
}

// Keep editable placeholders and minor units visually subordinate to the whole amount.
export function mutedCurrencyDigit(amount,place){return place<0||(place>0&&Number.isFinite(amount)&&amount<10**place);}

// A stable example with a round local amount, independent of the user's dial.
export function compactFxExample(rate){if(!Number.isFinite(rate)||rate<=0)return null;const scale=10**Math.floor(Math.log10(rate));const candidates=[scale/2,scale,scale*2,scale*5,scale*10].filter(n=>n>0);const local=candidates.reduce((a,b)=>Math.abs(Math.log(b/rate))<Math.abs(Math.log(a/rate))?b:a);return {local,home:local/rate};}

// All displayed amounts derive from one edited amount via a common base.
export function currencyAcross(amount,from,to,base,rates){if(!Number.isFinite(amount)||amount<0)return null;if(from===to)return amount;const a=cachedFx(rates,base,from),b=cachedFx(rates,base,to);return a?.rate>0&&b?.rate>0?amount/a.rate*b.rate:null;}
