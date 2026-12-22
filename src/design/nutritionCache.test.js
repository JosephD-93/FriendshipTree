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

import {cofidSheetKind} from "./nutritionPackParsers.js";
test("CoFID 2021 actual numbered workbook tabs match nutrient sheets",()=>{
 assert.equal(cofidSheetKind("1.3 Proximates"),"proximates");
 assert.equal(cofidSheetKind("1.4 Inorganics"),"inorganics");
 assert.equal(cofidSheetKind("1.5 Vitamins"),"vitamins");
 assert.equal(cofidSheetKind("Proximates"),"proximates");
 assert.equal(cofidSheetKind("1.6 Vitamin Fractions"),null);
 assert.equal(cofidSheetKind("1.7 Saturated fatty acids per 100g fatty acids"),null);
});
test("CoFID workbook descriptive headers and second-row tags join duplicate codes by name",()=>{
 const headers=[{number:1,cells:{A:"Food Code",B:"Food Name",C:"Description",D:"Group",E:"Energy (kcal) (kcal)",F:"Protein (g)"}},{number:2,cells:{E:"KCALS",F:"PROT"}}];
 const mineralHeaders=[{number:1,cells:{A:"Food Code",B:"Food Name",C:"Description",D:"Group",E:"Calcium (mg)"}},{number:2,cells:{E:"CA"}}];
 const p=cofidProfilesFromSheets([[...headers,{number:4,cells:{A:"13-669",B:"Food A",D:"D",E:"10",F:"1"}},{number:5,cells:{A:"13-669",B:"Food B",D:"D",E:"20",F:"2"}}],[...mineralHeaders,{number:4,cells:{A:"13-669",B:"Food B",D:"D",E:"200"}},{number:5,cells:{A:"13-669",B:"Food A",D:"D",E:"100"}}]]);
 assert.equal(Object.keys(p).length,2);
 assert.deepEqual(p["cofid:13-669-1"].nutrients,{kcal:10,protein:1,calcium:100});
 assert.deepEqual(p["cofid:13-669-2"].nutrients,{kcal:20,protein:2,calcium:200});
});

test("CoFID descriptive headers work without guide acronyms",()=>{
 const prox=[{number:1,cells:{A:"Food Code",B:"Food Name",C:"Description",D:"Group",E:"Energy (kcal) (kcal)",F:"Protein (g)",G:"AOAC fibre (g)",H:"Total sugars (g)"}},{number:4,cells:{A:"11-001",B:"Bread",D:"A",E:"250",F:"9",G:"4",H:"0"}}];
 const mineral=[{number:1,cells:{A:"Food Code",B:"Food Name",D:"Group",E:"Calcium (mg)",F:"Iron (mg)"}},{number:4,cells:{A:"11-001",B:"Bread",D:"A",E:"50",F:"2"}}];
 const vit=[{number:1,cells:{A:"Food Code",B:"Food Name",D:"Group",E:"Vitamin B12 (µg)",F:"Folate (µg)"}},{number:4,cells:{A:"11-001",B:"Bread",D:"A",E:"0",F:"25"}}];
 assert.deepEqual(cofidProfilesFromSheets([prox,mineral,vit])["cofid:11-001"].nutrients,{kcal:250,protein:9,fiber:4,sugar:0,calcium:50,iron:2,b12:0,folate:25});
});

test("CoFID mineral tab without code heading joins by unique name and group, never row position",()=>{
 const h={number:1,cells:{A:"NUMB",B:"NAME",C:"GROUP",D:"KCALS",E:"PROT"}};
 const prox=[h,{number:4,cells:{A:"11-001",B:"Bread",C:"A",D:"250",E:"9"}},{number:5,cells:{A:"11-002",B:"Rice",C:"A",D:"130",E:"2"}},{number:6,cells:{A:"11-003",B:"Rice",C:"B",D:"135",E:"3"}}];
 const mineral=[{number:1,cells:{A:"Unrecognised ID",B:"NAME",C:"GROUP",D:"CA",E:"FE"}},{number:4,cells:{A:"11-003",B:"Rice",C:"B",D:"8",E:"1"}},{number:5,cells:{A:"11-001",B:"Bread",C:"A",D:"50",E:"2"}},{number:6,cells:{A:"11-002",B:"Rice",C:"A",D:"5",E:"0"}},{number:7,cells:{B:"Unmatched",C:"A",D:"99",E:"4"}}];
 const p=cofidProfilesFromSheets([mineral,prox]);assert.equal(Object.keys(p).length,3);
 assert.equal(p["cofid:11-001"].nutrients.calcium,50);assert.equal(p["cofid:11-002"].nutrients.calcium,5);assert.equal(p["cofid:11-002"].nutrients.iron,0);assert.equal(p["cofid:11-003"].nutrients.calcium,8);
});
test("CoFID missing-code sheet refuses ambiguous same name and group",()=>{
 const h={number:1,cells:{A:"NUMB",B:"NAME",C:"GROUP",D:"KCALS",E:"PROT"}};
 const p=cofidProfilesFromSheets([[h,{number:4,cells:{A:"11-001",B:"Bread",C:"A",D:"250",E:"9"}},{number:5,cells:{A:"11-002",B:"Bread",C:"A",D:"240",E:"8"}}],[{number:1,cells:{B:"NAME",C:"GROUP",D:"CA"}},{number:4,cells:{B:"Bread",C:"A",D:"50"}}]]);
 assert.equal(p["cofid:11-001"].nutrients.calcium,undefined);assert.equal(p["cofid:11-002"].nutrients.calcium,undefined);
});
