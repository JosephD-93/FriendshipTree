import test from "node:test";
import assert from "node:assert/strict";
import {weatherLocationAt,weatherSlots,weatherRequestGroups,weatherUrl,parseWeatherData,weatherForSlot,weatherKind,coarseWeatherLocation} from "./dailyWeatherModel.js";
import {historicalTravelDay} from "./historicalTravelDay.js";
import {normaliseRecord} from "./travelTimeModel.js";
const t=s=>Date.parse(s);
const day="2026-12-27",nowMs=t("2026-12-26T12:00Z"),today="2026-12-26";
const home={lat:53.3651,lng:-2.0043,placeId:"home"};
const places=[{id:"home",name:"Home",status:"recognised",...home},{id:"school",name:"School",lat:53.331,lng:-2.112,status:"recognised"}];
const f=normaliseRecord({type:"flight",number:"TEST",origin:"LHR",destination:"CAN",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00",departureZone:"Europe/London",arrivalZone:"Asia/Shanghai"});
const base={day,nowMs,today,home,places,travel:[f],prefs:{aliases:[{name:"CAN",label:"Guangzhou",lat:23.392,lng:113.299},{name:"LHR",label:"London Heathrow",lat:51.47,lng:-0.46}]}};
test("coordinates are rounded and locations only chosen from supported evidence",()=>{
 assert.deepEqual(coarseWeatherLocation(home),{lat:53.35,lng:-2,key:"53.35,-2.00"});
 assert.equal(weatherLocationAt({...base,ms:t("2026-12-27T03:00Z")}).transit,true);
 assert.equal(weatherLocationAt({...base,ms:t("2026-12-27T10:00Z")}).label,"Guangzhou");
 assert.equal(weatherLocationAt({...base,prefs:{},ms:t("2026-12-27T10:00Z")}).unresolved,true);
 assert.equal(weatherLocationAt({...base,travel:[],ms:t("2026-12-27T10:00Z")}).source,"home fallback");
 assert.equal(weatherLocationAt({...base,day:"2026-12-20",travel:[],ms:t("2026-12-20T12:00Z")}).unresolved,true);
});
test("recorded history takes precedence over planned destinations; hidden stays excluded",()=>{
 const ms=t("2026-12-27T11:00Z"),visit={day,start:0,end:1440,startMs:ms-3600000,endMs:ms+3600000,placeId:"school"};
 const p={...base,nowMs:ms+3600000,today:day,ms,visits:[visit]};
 assert.equal(weatherLocationAt(p).label,"School");
 assert.equal(weatherLocationAt({...p,places:places.map(x=>x.id==="school"?{...x,status:"hidden"}:x)}).label,"Guangzhou");
 assert.equal(weatherLocationAt({...p,prefs:{days:[{day,label:"Manual",lat:0,lng:0}]}}).label,"Manual");
});
test("international daily axis maps hourly slots to real UTC instants and local labels",()=>{
 const axis=historicalTravelDay([f],day),slots=weatherSlots({...base,axis});
 assert.ok(slots.length);
 assert.equal(slots[0].ms,axis.startMs+slots[0].minute*60000);
 assert.equal(slots[0].time,axis.stampAt(slots[0].minute).time);
 assert.ok(slots.some(s=>s.location.transit));
 assert.ok(slots.some(s=>s.location.label==="Guangzhou"));
 const groups=weatherRequestGroups(slots,nowMs);
 assert.ok(groups.length&&groups.every(g=>g.loc.key==="23.40,113.30"));
});
test("forecast and archive requests use only coarse coordinates, date and supported fields",()=>{
 const loc=coarseWeatherLocation(home),slots=[{location:loc,ms:t("2026-12-27T12:00Z")},{location:loc,ms:t("2026-12-15T12:00Z")},{location:loc,ms:t("2027-02-01T12:00Z")}];
 const groups=weatherRequestGroups(slots,nowMs);
 assert.equal(groups.length,2);
 const forecast=new URL(weatherUrl(groups[0])),archive=new URL(weatherUrl(groups[1]));
 assert.equal(forecast.hostname,"api.open-meteo.com");assert.equal(archive.hostname,"archive-api.open-meteo.com");
 assert.equal(forecast.searchParams.get("latitude"),"53.35");assert.equal(forecast.searchParams.get("timezone"),"GMT");
 assert.match(forecast.searchParams.get("hourly"),/precipitation_probability/);assert.doesNotMatch(archive.searchParams.get("hourly"),/precipitation_probability/);
 const doc={hourly:{time:[slots[0].ms/1000],temperature_2m:[7],weather_code:[0],precipitation_probability:[null]}};
 const parsed=parseWeatherData(doc);const row=weatherForSlot(slots[0],groups,{[groups[0].key]:{data:parsed}});
 assert.equal(row.temp,7);assert.equal(row.chance,null);assert.equal(weatherKind(row.code,0),"night");assert.equal(weatherKind(73),"snow");
 assert.throws(()=>parseWeatherData({hourly:{time:[]}}));
});
