import test from "node:test";
import assert from "node:assert/strict";
import {reconstructionClusterLanes,reconstructionColumns,reconstructionConnectionLabel,RECONSTRUCTION_JUMPS} from "./reconstructionTimeline.js";
test("only locally overlapping timeline cards share width",()=>{
 const rows=[{id:"a",start:0,end:30},{id:"b",start:60,end:100},{id:"c",start:70,end:90},{id:"d",start:120,end:150}];
 assert.deepEqual(reconstructionClusterLanes(rows,3).map(p=>[p.row.id,p.lane,p.count]),[["a",0,1],["b",0,2],["c",1,2],["d",0,1]]);
});

test("full-screen columns independently preserve locations and journeys",()=>{
 const a={id:"location",kind:"location",start:0,end:30},b={id:"journey",kind:"journey",start:20,end:60};
 assert.deepEqual(reconstructionColumns([a,b]),{locations:[a],journeys:[b]});
 assert.deepEqual(RECONSTRUCTION_JUMPS,[["8",480],["12",720],["16",960],["20",1200],["24",1440]]);
});
test("Wi-Fi rail shows linked place number or network name, not a signal icon",()=>{
 const row={placeId:"p",title:"Wi-Fi: Home network → 34. Home"};
 assert.equal(reconstructionConnectionLabel(row,[{id:"p",name:"34. Home"}]),"34");
 assert.equal(reconstructionConnectionLabel({title:"Wi-Fi: Café network → Cafe"},[]),"Café network");
 assert.equal(reconstructionConnectionLabel({title:"Wi-Fi: Office network → 7b Office"},[]),"7b");
});
