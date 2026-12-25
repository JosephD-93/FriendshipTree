import test from "node:test";
import assert from "node:assert/strict";
import {christmasDay,snowDepth,addPowder,dustAfterShake,shakeMagnitude,shakeDetector,snowEnabled,SNOW_DEFAULTS,snowBridge,SCROLL_SETTLE_MS} from "./christmasSnow.js";
test("snow only activates on Christmas dates and can be disabled",()=>{
 assert.equal(christmasDay("2026-12-25"),true);assert.equal(christmasDay("2026-12-24"),false);assert.equal(christmasDay("2026-12-26"),false);
 assert.equal(snowEnabled({getItem:()=>null}),true);assert.equal(snowEnabled({getItem:()=>"off"}),false);
});
test("powder deposition is bounded and decreases toward bottom",()=>{
 assert.equal(snowDepth(0,600),12);assert.ok(snowDepth(300,600)<12);assert.equal(snowDepth(600,600),12*.55);
 const pile=new Float32Array(9);for(let i=0;i<100;i++)addPowder(pile,4,2,8);
 assert.equal(pile[4],8);assert.equal(pile[0],0);assert.ok(pile.every(v=>v<=8));
 dustAfterShake(pile);assert.ok(Math.abs(pile[4]-1.12)<1e-5);assert.ok(pile.every(v=>v>0));
 assert.equal(SNOW_DEFAULTS.texture,65);
});
test("shake requires repeated strong impulses and enforces cooldown",()=>{
 const hit=shakeDetector();assert.equal(hit(18,0),false);assert.equal(hit(18,40),false);assert.equal(hit(4,100),false);assert.equal(hit(19,180),true);assert.equal(hit(20,400),false);assert.equal(hit(18,1800),false);assert.equal(hit(18,1950),true);
 assert.equal(shakeMagnitude({x:3,y:4,z:0}),5);assert.equal(shakeMagnitude({x:null,y:4,z:0}),0);
});

test("nearby toolbar buttons join only once both have accumulated powder",()=>{
 const a={group:"tools",x:10,y:50,width:44,mean:6},b={group:"tools",x:60,y:50,width:44,mean:6};
 assert.ok(snowBridge(a,b)>0);
 assert.equal(snowBridge(a,{...b,mean:2}),0);
 assert.equal(snowBridge(a,{...b,x:72}),0);
 assert.equal(snowBridge(a,{...b,y:100}),0);
 assert.equal(snowBridge(a,{...b,group:"other"}),0);
 assert.equal(snowBridge(a,{...b,group:null}),0);
 assert.ok(snowBridge(a,{...b,mean:3})<snowBridge(a,b));
 assert.equal(SCROLL_SETTLE_MS,180);
});
