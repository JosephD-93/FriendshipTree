import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {currencyForZone,validateRate,readFx,writeFx,cachedFx,convertFx,dialStep,fetchFx,wheelPlaces,wheelDigit,spinCurrency,currencyDecimals,displayCurrency,fxFreshness,normaliseFxDisplay,preferredCurrencyDisplay,fxCurrencyColour,mutedCurrencyDigit} from "./currencyCalculator.js";
const now=Date.parse("2026-12-28T00:00:00Z"),raw={base:"GBP",quote:"VND",date:"2026-12-24",rate:33000};
test("Currency suggestions and instant bidirectional calculation",()=>{
 assert.equal(currencyForZone("Asia/Ho_Chi_Minh"),"VND");
 assert.equal(currencyForZone("Asia/Saigon"),"VND");
 assert.equal(currencyForZone("Europe/London"),"GBP");
 assert.equal(currencyForZone("Unknown"),null);
 assert.equal(convertFx(330000,33000),10);
 assert.equal(convertFx(10,33000,false),330000);
 assert.equal(convertFx(10,undefined),null);
 assert.equal(convertFx(-1,33000),null);
 assert.equal(dialStep("VND"),10000);
});
test("Cached data retains source date and works in reverse; invalid response rejected",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const rate=validateRate(raw,"GBP","VND",now);
 writeFx(storage,{base:"GBP",target:"VND",rates:{"GBP/VND":rate}});
 const p=readFx(storage);assert.equal(p.rates["GBP/VND"].date,raw.date);
 assert.equal(cachedFx(p.rates,"VND","GBP").rate,1/33000);
 assert.equal(cachedFx(p.rates,"GBP","GBP").rate,1);
 for(const invalid of [{...raw,rate:0},{...raw,rate:"33000"},{...raw,quote:"USD"},{...raw,date:"2099-12-24"}])assert.throws(()=>validateRate(invalid,"GBP","VND",now));
});
test("Refresh sends only validated currency codes to fixed HTTPS provider",async()=>{
 const out=await fetchFx("GBP","VND",async(url,opts)=>{assert.equal(url,"https://api.frankfurter.dev/v2/rate/gbp/vnd");assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");return {ok:true,json:async()=>({...raw,date:"2020-12-24"})}});
 assert.equal(out.rate,33000);
 await assert.rejects(()=>fetchFx("../","VND",()=>{throw Error("must not fetch")}));
 await assert.rejects(()=>fetchFx("GBP","VND",async()=>({ok:false,status:503})),/503/);
});
test("Calculator JSX is valid and wired into daily view",()=>{
 const c=readFileSync(new URL("./CurrencyCalculator.jsx",import.meta.url),"utf8");parse(c,{sourceType:"module",plugins:["jsx"]});assert.match(c,/role="spinbutton"/);assert.match(c,/bank\("local",target\)/);assert.match(c,/bank\("home",base\)/);assert.match(c,/Refresh exchange rate/);
 assert.match(readFileSync(new URL("./DailyActivityGrid.jsx",import.meta.url),"utf8"),/<CurrencyCalculator palette=\{p\}/);
});

test("Digit wheels adapt to travel currencies, carry, borrow and preserve minor units",()=>{
 assert.equal(currencyDecimals("VND"),0);assert.equal(currencyDecimals("GBP"),2);
 assert.equal(wheelPlaces("VND").length,9);assert.equal(wheelPlaces("GBP").length,6);
 assert.deepEqual(wheelPlaces("JPY").slice(-1),[0]);
 assert.equal(wheelDigit(345000,"VND",4),4);
 assert.equal(wheelDigit(12.35,"GBP",-2),5);
 assert.equal(spinCurrency(99000,"VND",3,1),100000);
 assert.equal(spinCurrency(10,"GBP",-2,-1),9.99);
 assert.equal(spinCurrency(0,"GBP",0,-1),0);
 assert.equal(convertFx(spinCurrency(320000,"VND",4,1),33000),10);
 assert.equal(convertFx(spinCurrency(9,"GBP",0,1),33000,false),330000);
 assert.equal(wheelPlaces("GBP",123456).length,8);
});

test("Adaptive precision simplifies only display, and exact mode retains minor units",()=>{
 assert.deepEqual(displayCurrency(12.345,"GBP"),{amount:12.35,decimals:2,approximate:false});
 assert.deepEqual(displayCurrency(128.76,"GBP"),{amount:129,decimals:0,approximate:true});
 assert.deepEqual(displayCurrency(1287.65,"GBP"),{amount:1290,decimals:0,approximate:true});
 assert.deepEqual(displayCurrency(1287.65,"GBP",true),{amount:1287.65,decimals:2,approximate:false});
 assert.deepEqual(displayCurrency(1234567,"VND"),{amount:1230000,decimals:0,approximate:true});
 assert.equal(displayCurrency(12345,"VND").amount,12345);
 assert.equal(convertFx(1234567,33000),1234567/33000);
 assert.equal(displayCurrency(null,"GBP").amount,null);
});
test("Rate light tracks last successful refresh, not source date",()=>{
 const day=86400000,rate={updated:now,date:"2026-12-24"};
 assert.equal(fxFreshness(rate,now+day-1),"green");
 assert.equal(fxFreshness(rate,now+day),"amber");
 assert.equal(fxFreshness(rate,now+7*day-1),"amber");
 assert.equal(fxFreshness(rate,now+7*day),"red");
 assert.equal(fxFreshness(null,now),"red");
});

test("Personal rounding examples, exact input and per-currency colours",()=>{
 const prefs=normaliseFxDisplay({rounding:"balanced",byCode:{GBP:{steps:{medium:5},mode:"custom",colour:"#123456"},VND:{mode:"country"}}});
 assert.equal(preferredCurrencyDisplay(128.76,"GBP",prefs).amount,130);
 assert.equal(preferredCurrencyDisplay(128.76,"GBP",prefs,true).amount,128.76);
 assert.equal(preferredCurrencyDisplay(128.76,"GBP",{rounding:"exact"}).amount,128.76);
 assert.equal(fxCurrencyColour("GBP","home",prefs,{theme:"#00ff00",timezone:"#0000ff"}),"#123456");
 assert.equal(fxCurrencyColour("VND","local",prefs,{theme:"#00ff00",timezone:"#0000ff"}),"#e34c4c");
 assert.equal(fxCurrencyColour("VND","local",{}, {theme:"#00ff00",timezone:"#0000ff"}),"#0000ff");
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 writeFx(storage,{base:"GBP",target:"VND",rates:{},display:prefs});
 assert.deepEqual(readFx(storage).display,prefs);
});

test("Leading zeroes and decimal digits are muted without dimming significant whole digits",()=>{
 assert.equal(mutedCurrencyDigit(12.34,3),true);
 assert.equal(mutedCurrencyDigit(12.34,1),false);
 assert.equal(mutedCurrencyDigit(100,1),false);
 assert.equal(mutedCurrencyDigit(0,0),false);
 assert.equal(mutedCurrencyDigit(12.34,-1),true);
 assert.equal(mutedCurrencyDigit(12.34,-2),true);
});

test("Currency and usage widgets appear in both daily calendar modes",()=>{const grid=readFileSync(new URL("./DailyActivityGrid.jsx",import.meta.url),"utf8"),photos=readFileSync(new URL("./CalendarPhotoView.jsx",import.meta.url),"utf8");assert.equal((grid.match(/<CurrencyCalculator palette=/g)||[]).length,1);assert.ok(grid.indexOf("<CurrencyCalculator palette=")<grid.indexOf("<DeviceZoneSuggestion rows="));assert.match(photos,/<CurrencyCalculator palette=\{palette\}/);assert.match(photos,/<TravelDataWidget palette=\{palette\}/);});

test("Launcher travel widgets are registered and use local storage and guarded refresh",()=>{const root="../../android/app/src/main/",read=path=>readFileSync(new URL(root+path,import.meta.url),"utf8"),java="java/io/github/josephd93/friendshiptree/";const manifest=read("AndroidManifest.xml");assert.match(manifest,/android:name="\.TravelCurrencyWidget"/);assert.match(manifest,/android:name="\.TravelDataHomeWidget"/);const fx=read(java+"TravelCurrencyWidget.java");assert.match(fx,/TravelNetworkPolicy.requireAutomatic/);assert.match(fx,/BigDecimal/);assert.match(fx,/setOnClickPendingIntent\(R.id.travel_digit/);assert.match(read(java+"TravelDataHomeWidget.java"),/querySummaryForDevice/);assert.match(read(java+"TravelNetworkPlugin.java"),/syncCurrencyWidget/);assert.match(readFileSync(new URL("./TravelDataWidget.jsx",import.meta.url),"utf8"),/Travel mode/);});

test("Launcher currency banks share whole-place columns and reserve blank minor-unit space",()=>{const root="../../android/app/src/main/",read=path=>readFileSync(new URL(root+path,import.meta.url),"utf8"),java="java/io/github/josephd93/friendshiptree/";const fx=read(java+"TravelCurrencyWidget.java");assert.match(fx,/bank\(c,v,id,true,whole,fractional\);bank\(c,v,id,false,whole,fractional\)/);assert.match(fx,/i>=-d/);assert.match(fx,/View.INVISIBLE/);assert.match(fx,/d>0\?"\.":""/);assert.match(fx,/\(i\+1\)%3==0/);assert.doesNotMatch(fx,/Tap digits/);const layout=read("res/layout/travel_currency_widget.xml");assert.ok(layout.indexOf("travel_fx_refresh")<layout.indexOf("travel_fx_pair")&&layout.indexOf("travel_fx_direction")<layout.indexOf("travel_fx_settings"));assert.equal((layout.match(/layout_height="0dp" android:layout_weight="1"/g)||[]).length,2);assert.match(read("res/layout/travel_data_widget.xml"),/android:text="●"/);assert.match(read(java+"TravelDataHomeWidget.java"),/received<requested/);});

test("Launcher widgets support explicit keyboard/reset, no title launch, and shared stack pages",()=>{const root="../../android/app/src/main/",read=path=>readFileSync(new URL(root+path,import.meta.url),"utf8"),java="java/io/github/josephd93/friendshiptree/";const fx=read(java+"TravelCurrencyWidget.java"),stack=read(java+"TravelWidgetStack.java"),data=read(java+"TravelDataHomeWidget.java");assert.match(fx,/travel_fx_pair,null/);assert.doesNotMatch(fx,/travel_fx_pair,launch/);assert.match(fx,/travel_fx_reset,action/);assert.match(fx,/travel_fx_keyboard,keyboard/);assert.match(read(java+"TravelAmountActivity.java"),/TravelCurrencyWidget.setAmount/);assert.match(fx,/TravelWidgetStack.shows\(c,id,false\)/);assert.match(data,/TravelWidgetStack.shows\(c,id,true\)/);assert.match(stack,/dataPage\(c,id\)/);assert.match(read("AndroidManifest.xml"),/android:name="\.TravelWidgetStack"/);assert.match(read("res/xml/travel_data_widget_info.xml"),/targetCellHeight="1"/);assert.match(data,/compact\?View.GONE:View.VISIBLE/);});

test("Travel usage defaults to whole device and supports real wake and rolling windows",async()=>{const {readNetworkPrefs,travelUsageInterval}=await import("./travelNetworkModel.js");assert.equal(readNetworkPrefs({getItem:()=>null}).scope,"device");assert.equal(readNetworkPrefs({getItem:()=>JSON.stringify({scope:"app",scopeChosen:true})}).scope,"app");const now=+new Date("2026-12-28T12:00:00"),wake=+new Date("2026-12-28T07:00:00");assert.deepEqual(travelUsageInterval("2026-12-28","rolling",now),{from:now-86400000,to:now});assert.deepEqual(travelUsageInterval("2026-12-28","wake",now,[wake]),{from:wake,to:now});assert.equal(travelUsageInterval("2026-12-28","wake",now,[]),null);});

import {compactFxExample} from "./currencyCalculator.js";
test("Collapsed currency card uses a stable round example and never invents a missing rate",()=>{assert.equal(compactFxExample(undefined),null);assert.deepEqual(compactFxExample(1),{local:1,home:1});const v=compactFxExample(33000);assert.equal(v.local,50000);assert.equal(v.home,50000/33000);assert.equal(compactFxExample(9).local,10);});

test("Collapsed usage reads data without requiring expansion and renders just three metrics",()=>{const c=readFileSync(new URL("./TravelDataWidget.jsx",import.meta.url),"utf8");parse(c,{sourceType:"module",plugins:["jsx"]});assert.doesNotMatch(c,/if\(!open\)return;let live/);assert.match(c,/if\(!open\)return <button[^\n]+\["wifi","mobile","tether"\]\.map/);});
test("All launcher root backgrounds use the shared palette and native rate can be read by calendar",()=>{const root="../../android/app/src/main/java/io/github/josephd93/friendshiptree/",read=name=>readFileSync(new URL(root+name+".java",import.meta.url),"utf8");assert.match(read("HomeWidgetTheme"),/setInt\(id,"setBackgroundColor",bg\(c\)\)/);for(const name of ["TaskWidgetProvider","TravelCurrencyWidget","TravelDataHomeWidget"])assert.match(read(name),/HomeWidgetTheme.root\(/);assert.match(read("TravelNetworkPlugin"),/currencyWidgetRate/);assert.match(read("TravelCurrencyWidget"),/JSONObject snapshot/);});

test("Native widget headers and metric columns use consistent spacing",()=>{const root="../../android/app/src/main/res/layout/",read=name=>readFileSync(new URL(root+name+".xml",import.meta.url),"utf8");for(const name of ["task_widget","travel_data_widget","travel_currency_widget"])assert.match(read(name),/android:padding="8dp"/);const data=read("travel_data_widget");for(const key of ["wifi","mobile","hotspot"]){assert.ok(data.includes("travel_data_"+key+"_label"));assert.ok(data.includes("travel_data_"+key+"_row"));}assert.match(data,/android:gravity="end"/);});

test("Collapsed currency and data share a row, while expanded panels fill the width",()=>{
 const read=name=>readFileSync(new URL("./"+name,import.meta.url),"utf8");
 const currency=read("CurrencyCalculator.jsx"),data=read("TravelDataWidget.jsx");
 const mini=currency.slice(currency.indexOf("if(!open)return <button"),currency.indexOf('return <section aria-label="Travel currency calculator"'));
 assert.match(mini,/compactMoney\(sample\.local,target\)/);
 assert.doesNotMatch(mini,/refresh\(false\)|<Settings|<ChevronDown/);
 for(const c of [currency,data]){parse(c,{sourceType:"module",plugins:["jsx"]});assert.match(c,/flex:"1 0 100%"/);}
 for(const name of ["DailyActivityGrid.jsx","CalendarPhotoView.jsx"]){const c=read(name);parse(c,{sourceType:"module",plugins:["jsx"]});assert.match(c,/className="ft-travel-mini-row"/);}
});
test("Native currency resizes to the data footprint and uses a cached two-amount mini layout",()=>{
 const root="../../android/app/src/main/",read=name=>readFileSync(new URL(root+name,import.meta.url),"utf8");
 const provider=read("res/xml/travel_currency_widget_info.xml"),data=read("res/xml/travel_data_widget_info.xml"),layout=read("res/layout/travel_currency_mini_widget.xml");
 for(const attr of ["minResizeWidth","minResizeHeight"]){const re=new RegExp('android:'+attr+'="([^"]+)"');assert.equal(provider.match(re)[1],data.match(re)[1]);}
 assert.equal((layout.match(/<TextView /g)||[]).length,2);
 assert.doesNotMatch(layout,/refresh|settings|direction/);
 const java=read("java/io/github/josephd93/friendshiptree/TravelCurrencyWidget.java");
 assert.match(java,/if\(compact\(c,id\)\)\{renderMini\(c,id\);return;\}/);
 const mini=java.slice(java.indexOf("private static void renderMini"),java.indexOf("static void render(Context"));
 assert.match(mini,/rate\(c\)/);assert.match(mini,/keyboard\(c,id,isLocal\)/);assert.doesNotMatch(mini,/download\(/);
});

test("Launcher mini layouts select correct orientation dimensions and keep amount entry available",()=>{
 const root="../../android/app/src/main/",read=name=>readFileSync(new URL(root+name,import.meta.url),"utf8"),java="java/io/github/josephd93/friendshiptree/";
 const theme=read(java+"HomeWidgetTheme.java"),fx=read(java+"TravelCurrencyWidget.java"),entry=read(java+"TravelAmountActivity.java"),data=read(java+"TravelDataHomeWidget.java"),mini=read("res/layout/travel_data_mini_widget.xml");
 assert.match(theme,/OPTION_APPWIDGET_MAX_HEIGHT/);assert.match(theme,/ORIENTATION_LANDSCAPE/);
 assert.match(fx,/HomeWidgetTheme.widgetHeight/);assert.match(fx,/keyboard\(c,id,isLocal\)/);
 assert.match(entry,/getBooleanExtra\("local"/);assert.match(entry,/setNeutralButton\("Reset"/);
 assert.match(data,/R.layout.travel_data_mini_widget/);assert.equal((mini.match(/<TextView /g)||[]).length,3);assert.match(mini,/orientation="horizontal"/);assert.doesNotMatch(mini,/settings|refresh|range|label/);
 const weather=readFileSync(new URL("./DailyWeather.jsx",import.meta.url),"utf8");parse(weather,{sourceType:"module",plugins:["jsx"]});assert.match(weather,/<Sun size=\{size\} color="#ffe34d"/);assert.match(weather,/<svg[^>]+fill="none"/);assert.match(weather,/<path stroke="#ffffff" d="M5.5 17/);assert.match(weather,/<header[^\n]+Show weather details[^\n]+<\/header>/);
});

import {currencyAcross} from "./currencyCalculator.js";
test("three currency conversion uses a single input, cached common-base rates and no invented rate",()=>{const rates={"GBP/VND":{rate:33000},"GBP/USD":{rate:1.25}};assert.equal(currencyAcross(330000,"VND","USD","GBP",rates),12.5);assert.equal(currencyAcross(12.5,"USD","VND","GBP",rates),330000);assert.equal(currencyAcross(10,"GBP","JPY","GBP",rates),null);const storage={getItem:()=>JSON.stringify({base:"GBP",target:"VND",third:"USD"})};assert.equal(readFx(storage).third,"USD")});
