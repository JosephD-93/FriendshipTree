import test from "node:test";
import assert from "node:assert/strict";
import {weatherTemperatureColor,weatherWaterColor,weatherTimeColor,weatherCoord,weatherSlots,weatherGroups,weatherUrl,weatherReading,weatherCondition,cacheFresh,readWeatherPrefs,saveWeatherCache} from "./dailyWeatherModel.js";
const day="2026-12-27",today="2026-12-26",start=Date.parse(day+"T00:00:00Z"),H=3600000;
const axis={length:1440,startMs:start,stampAt:m=>({day,time:String(Math.floor(m/60)).padStart(2,"0")+":00",zone:"UTC"})};
const base={day,today,axis,nowMs:start-H,home:{lat:53.41,lng:-2.21},places:[],travel:[]};
test("Only coarse valid coordinates leave device",()=>{
 assert.deepEqual(weatherCoord({lat:53.4123,lng:-2.1987}),{lat:53.4,lng:-2.2});
 assert.equal(weatherCoord({lat:null,lng:0}),null);assert.equal(weatherCoord({lat:91,lng:0}),null);
 const rows=weatherSlots(base),groups=weatherGroups(rows,start-H);
 assert.equal(groups.length,1);const url=new URL(weatherUrl(groups[0]));
 assert.equal(url.searchParams.get("latitude"),"53.4");assert.equal(url.searchParams.get("longitude"),"-2.2");assert.equal(url.searchParams.get("timezone"),"GMT");assert.equal(url.searchParams.get("timeformat"),"unixtime");
 assert.ok(!url.href.includes("Home"));
});
test("Travel forecast switches destination after arrival and does not invent weather in transit",()=>{
 const trip={type:"flight",origin:"AAA",destination:"BBB",startMs:start+5*H,endMs:start+10*H};
 const rows=weatherSlots({...base,travel:[trip],aliases:{aaa:{lat:51,lng:0,name:"Origin"},bbb:{lat:23,lng:113,name:"Destination"}}});
 assert.equal(rows[4].place.name,"Origin");assert.equal(rows[5].place,null);assert.equal(rows[5].reason,"In transit");assert.equal(rows[10].place.name,"Destination");
 const unmapped=weatherSlots({...base,travel:[trip]});assert.equal(unmapped[10].place,null);assert.equal(unmapped[10].unresolved,"BBB");
});
test("Recorded past visits use absolute time, hidden places excluded, no current-home fallback",()=>{
 const old={...base,today:"2026-12-28",nowMs:start+25*H};
 const visit={placeId:"a",startMs:start+8*H,endMs:start+10*H,lat:40,lng:20,label:"Recorded"};
 const rows=weatherSlots({...old,visits:[visit]});
 assert.equal(rows[8].place.source,"Recorded");assert.equal(rows[10].place,null);
 assert.equal(weatherSlots({...old,visits:[visit],places:[{id:"a",status:"hidden"}]})[8].place,null);
});
test("Current GPS is recent, manual day override works, unrelated future plan wins",()=>{
 const nowMs=start+9*H, current={t:nowMs,lat:10,lng:20};
 const opts={...base,today:day,nowMs,current,events:[{startTime:"13:00",endTime:"14:00",location:"Gym"}],places:[{id:"gym",name:"Gym",status:"recognised",lat:50,lng:1}]};
 const rows=weatherSlots(opts);assert.equal(rows[9].place.source,"Current area");assert.equal(rows[13].place.name,"Gym");
 assert.equal(weatherSlots({...opts,current:{...current,t:nowMs-3*H}})[9].place.source,"Home (assumed)");
 assert.equal(weatherSlots({...opts,override:{lat:60,lng:30,name:"Manual"}})[13].place.name,"Manual");
});
test("Unix hourly alignment, null safety, archive and forecast horizon",()=>{
 const doc={hourly:{time:[start/1000],temperature_2m:[0],weather_code:[0],precipitation_probability:[null],is_day:[0]}};
 const reading=weatherReading(doc,start+30*60000);assert.equal(reading.temp,0);assert.equal(reading.chance,null);assert.equal(weatherCondition(reading.code,reading.isDay),"moon");
 assert.equal(weatherReading(doc,start+H),null);
 const rows=weatherSlots({...base,override:{lat:1,lng:1}});const groups=weatherGroups(rows,start+10*24*H);
 assert.equal(groups[0].historical,true);assert.match(weatherUrl(groups[0]),/archive-api/);
 assert.equal(new URL(weatherUrl(groups[0])).searchParams.get("hourly").includes("precipitation_probability"),false);
 assert.equal(weatherGroups(weatherSlots({...base}),start-20*24*H).length,0);
});
test("Cache is opt-in, bounded, and freshness depends on dataset",()=>{
 const store={data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}};
 assert.equal(readWeatherPrefs(store).enabled,false);
 assert.equal(cacheFresh({at:start},{historical:false},start+H),false);
 assert.equal(cacheFresh({at:start},{historical:true},start+H),true);
 saveWeatherCache(store,Object.fromEntries(Array.from({length:100},(_,i)=>[i,{at:i,doc:{}}])));
 assert.equal(Object.keys(JSON.parse(Object.values(store.data)[0])).length,70);
});

import {airportForLabel,parseAirportDirectory,readWeatherAirports} from "./weatherAirports.js";
test("Recognise airport codes only in flight context, using offline approximate coordinates",()=>{
 assert.equal(airportForLabel("LHR").name,"London Heathrow Airport");
 assert.equal(airportForLabel("CAN").city,"Guangzhou");
 assert.equal(airportForLabel("Unknown place"),null);
 const trip={type:"flight",origin:"LHR",destination:"CAN",startMs:start+5*H,endMs:start+10*H};
 const rows=weatherSlots({...base,travel:[trip]});
 assert.equal(rows[4].place.source,"Airport area (assumed)");
 assert.equal(rows[5].place,null);
 assert.equal(rows[10].place.name,"Guangzhou Baiyun International Airport (CAN)");
 assert.equal(rows[10].place.lat,23.4);
 assert.equal(rows[10].place.lng,113.3);
 const train=weatherSlots({...base,travel:[{...trip,type:"train"}]});
 assert.equal(train[10].place,null);
 assert.equal(airportForLabel("LHR",readWeatherAirports({getItem:()=>null})).code,"LHR");
});
test("Directory parser handles quoted CSV and rejects ambiguous, invalid and closed airports",()=>{
 const header="iata_code,name,latitude_deg,longitude_deg,type,scheduled_service,municipality,iso_country,icao_code";
 const rows=Array.from({length:110},(_,i)=>"A"+String.fromCharCode(65+Math.floor(i/26))+String.fromCharCode(65+i%26)+',"Airport, ""Example""",51.471,-0.459,large_airport,yes,Example,GB,');
 rows.push("ZZZ,Closed,1,2,closed,yes,Somewhere,GB,","YYY,Invalid,100,2,large_airport,yes,Somewhere,GB,","XXX,Duplicate,1,2,large_airport,yes,Somewhere,GB,","XXX,Duplicate2,3,4,large_airport,yes,Somewhere,GB,");
 const db=parseAirportDirectory([header,...rows].join("\n"));
 assert.equal(Object.keys(db).length,110);assert.equal(db.AAA.name,'Airport, "Example"');assert.equal(db.AAA.lat,51.45);assert.equal(db.ZZZ,undefined);assert.equal(db.XXX,undefined);assert.equal(airportForLabel("Example",db),null);
 assert.throws(()=>parseAirportDirectory("wrong,header\n1,2"));
});

test("Recent GPS prevents old travel destination or home taking over the rest of today",()=>{
 const nowMs=start+9*H,current={t:nowMs,lat:10,lng:20};
 const last={type:"flight",origin:"LHR",destination:"CAN",startMs:start-H,endMs:start+2*H};
 const rows=weatherSlots({...base,today:day,nowMs,current,travel:[last]});
 assert.equal(rows[14].place.key,"10,20");assert.equal(rows[20].place.key,"10,20");
});

test("Weather temperature spectrum and rain probability thresholds",()=>{
 assert.equal(weatherTemperatureColor(0),"#ffffff");
 assert.equal(weatherTemperatureColor(15),"#ffe34d");
 assert.equal(weatherTemperatureColor(25),"#ff941f");
 assert.equal(weatherTemperatureColor(35),"#c51f32");
 assert.equal(weatherTemperatureColor(55),"#59216f");
 assert.notEqual(weatherTemperatureColor(20),weatherTemperatureColor(25));
 assert.equal(weatherTemperatureColor(null),"#9299a3");
 for(const [value,color] of [[0,"#9299a3"],[5,"#9299a3"],[6,"#ffffff"],[20,"#ffffff"],[21,"#83cfff"],[50,"#83cfff"],[51,"#388df0"],[100,"#388df0"],[null,"#9299a3"]])assert.equal(weatherWaterColor(value),color);
});
test("Weather time uses daylight at the recorded location and marks peak temperature",()=>{
 const row={ms:7*H,reading:{temp:25,sunrise:6*H,sunset:18*H,isDay:1}};
 assert.equal(weatherTimeColor(row,30),"#ffa13b");
 assert.equal(weatherTimeColor({...row,ms:18*H,reading:{...row.reading,isDay:0}},30),"#ffffff");
 assert.equal(weatherTimeColor(row,25),"#f05252");
 assert.equal(weatherTimeColor({reading:{temp:20,isDay:1}},25),"#ffa13b");
 assert.equal(weatherTimeColor({...row,reading:{...row.reading,isDay:null}},30),"#ffa13b");
 assert.equal(weatherTimeColor({reading:null},25),"#9299a3");
});

import {namedWeatherPlace,weatherFreshness,pinnedWeatherSlots,normalizeWeatherPins} from "./dailyWeatherModel.js";
test("known current location names are retained only for matching coarse coordinates",()=>{assert.equal(namedWeatherPlace({lat:10.01,lng:20.01},[],{city:{lat:10,lng:20,name:"City"}}).name,"City");assert.equal(namedWeatherPlace({lat:11,lng:20},[],{city:{lat:10,lng:20,name:"City"}}).name,"Unnamed area");});
test("weather freshness is configurable and turns red after 24 hours",()=>{assert.equal(weatherFreshness(start,start+2*H,3),"green");assert.equal(weatherFreshness(start,start+3*H,3),"amber");assert.equal(weatherFreshness(start,start+24*H,3),"red");});
test("pinned weather uses its own civil day and zone",()=>{const pin={id:"home",name:"Home",lat:53,lng:-2,zone:"Europe/London"};assert.equal(normalizeWeatherPins([pin]).length,1);assert.equal(pinnedWeatherSlots(pin,day)[0].day,day);assert.equal(pinnedWeatherSlots({...pin,zone:"Asia/Ho_Chi_Minh"},day)[0].ms,start-7*H);});
