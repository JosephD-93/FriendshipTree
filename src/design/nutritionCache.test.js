import test from "node:test";
import assert from "node:assert/strict";
import {cacheKey,readNutritionCache,writeNutritionCache,cachedNutritionProfiles,nutritionUsage,recordNutritionUsage} from "./nutritionCache.js";
import {parseUSDAOfflinePack} from "./offlineNutritionPack.js";
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test("cached lookups survive sessions and normalise query spacing",()=>{const s=storage(),now=1000,k=cacheKey("usda-search","  Red  Apple ");assert.equal(k,"usda-search:red apple");writeNutritionCache(s,k,[{id:"usda:1",name:"Apple",nutrients:{kcal:52}}],100,now);assert.equal(readNutritionCache(s,k,1050)[0].name,"Apple");assert.equal(readNutritionCache(s,k,1100),null);assert.equal(cachedNutritionProfiles(s)["usda:1"].cached,true)});
test("local demo quota tracks attempts and temporarily blocks after 429",()=>{const s=storage(),now=100000000;for(let i=0;i<30;i++)recordNutritionUsage(s,false,{attempt:true},now);assert.equal(nutritionUsage(s,false,now).hour,30);assert.equal(nutritionUsage(s,true,now).hour,0);recordNutritionUsage(s,false,{blocked:true,remaining:0},now);assert.equal(nutritionUsage(s,false,now).remainingHeader,0);assert.equal(nutritionUsage(s,false,now+3600000).blockedUntil,0);assert.equal(nutritionUsage(s,false,now+3600000).hour,0)});
test("offline USDA JSON retains numeric nutrient values and leaves missing unknown",()=>{const p=parseUSDAOfflinePack({FoundationFoods:[{fdcId:123,description:"Example food",dataType:"Foundation",foodNutrients:[{nutrient:{id:1008,unitName:"kcal"},amount:52}]}]})["usda:123"];assert.equal(p.nutrients.kcal,52);assert.equal(p.nutrients.protein,undefined);assert.equal(p.offline,true);assert.throws(()=>parseUSDAOfflinePack({invalid:[]}),/JSON/);});

import {csvRows,csvObjects,zipEntries,NUTRITION_PACKS} from "./nutritionPackArchive.js";
import {cofidProfilesFromSheets,parseSRArchive} from "./nutritionPackParsers.js";
test("official packs are independent and have fixed version identifiers",()=>{assert.equal(new Set(NUTRITION_PACKS.map(x=>x.id)).size,3);assert.ok(NUTRITION_PACKS.every(x=>x.url.startsWith("https://")&&x.version));});
test("CSV preserves quoted commas, quotes, line breaks and blank values",()=>{assert.deepEqual([...csvRows('a,b\r\n"one, two","three""four"\r\n"line\nbreak",\r\n')],[["a","b"],["one, two",'three"four'],["line\nbreak",""]]);assert.deepEqual([...csvObjects("id,value\n1,0\n2,\n")],[{id:"1",value:"0"},{id:"2",value:""}]);});
test("invalid or truncated ZIP is rejected before decoding",()=>{assert.throws(()=>zipEntries(new Uint8Array(8)),/ZIP/);});
test("CoFID joins by food code and preserves zero, traces and basis",()=>{
 const h={number:1,cells:{A:"NUMB",B:"NAME",C:"GROUP",D:"KCALS",E:"PROT",F:"AOACFIB"}};
 const profiles=cofidProfilesFromSheets([[h,{number:4,cells:{A:"11-001",B:"Bread",C:"A",D:"250",E:"9",F:"Tr"}},{number:5,cells:{A:"14-001",B:"Beer",C:"QA",D:"40",E:"0",F:"N"}}],[{number:2,cells:{A:"NUMB",B:"NAME",C:"GROUP",D:"CA"}},{number:4,cells:{A:"11-001",B:"Bread",C:"A",D:"50"}}]]);
 assert.deepEqual(profiles["cofid:11-001"].nutrients,{kcal:250,protein:9,calcium:50});
 assert.equal(profiles["cofid:11-001"].basis,"g");
 assert.equal(profiles["cofid:14-001"].basis,"ml");assert.equal(profiles["cofid:14-001"].nutrients.protein,0);assert.equal(profiles["cofid:14-001"].nutrients.fiber,undefined);
});
test("SR archive refuses incomplete reference data",async()=>{const enc=new TextEncoder(),entries=new Map([["food.csv",async()=>enc.encode("fdc_id,description\n1,Apple\n")],["nutrient.csv",async()=>enc.encode("id,unit_name\n1008,kcal\n")],["food_nutrient.csv",async()=>enc.encode("fdc_id,nutrient_id,amount\n1,1008,52\n")]]);await assert.rejects(parseSRArchive(entries),/incomplete/);});
