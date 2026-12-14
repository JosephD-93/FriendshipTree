import test from "node:test";
import assert from "node:assert/strict";
import {markerPrefs,orderedMarkers,toggleMarker,moveMarker,resetMarkerOrder,extraMarkerId,readBodyMarkerPrefs} from "./healthMarkerPreferences.js";
const items=[{id:"c",label:"Vitamin C"},{id:"b",label:"bone mass"},{id:"a",label:"Albumin"},{id:"d",label:"Vitamin D"}];
const order=(raw,rows=items)=>orderedMarkers(rows,raw).map(r=>r.id);
test("measured markers default alphabetical, new measured markers append after saved custom order",()=>{
 assert.deepEqual(order({}),["a","b","c","d"]);
 const p=moveMarker({},items,["a","b","c","d"],"d","a");assert.deepEqual(order(p),["d","a","b","c"]);
 assert.deepEqual(order(p,[...items,{id:"e",label:"A1c"}]),["d","a","b","c","e"]);
 assert.deepEqual(order(resetMarkerOrder(p)),["a","b","c","d"]);
});
test("favourite filter reordering retains hidden marker slots and does not change favourite membership",()=>{
 let p=toggleMarker(toggleMarker({},"a"),"c");
 const moved=moveMarker(p,items,["a","c"],"c","a");assert.deepEqual(order(moved),["c","b","a","d"]);assert.deepEqual(moved.favourites,["a","c"]);
 assert.deepEqual(resetMarkerOrder(moved).favourites,["a","c"]);assert.deepEqual(toggleMarker(moved,"a").favourites,["c"]);
});
test("stable original test identity survives catalogue renames, separates different units",()=>{
 assert.equal(extraMarkerId({name:"Old test",unit:"mg/L"}),extraMarkerId({name:"Better label",reportedName:"Old test",unit:"mg/L"}));
 assert.notEqual(extraMarkerId({name:"Test",unit:"mg/L"}),extraMarkerId({name:"Test",unit:"mmol/L"}));
 assert.deepEqual(markerPrefs({order:["a","a",false],favourites:[null,"b"]}),{order:["a"],favourites:["b"]});
 assert.deepEqual(readBodyMarkerPrefs({getItem:()=>"{bad"}),{order:[],favourites:[]});
});
