import test from "node:test";
import assert from "node:assert/strict";
import {christmasDay,snowDepth,addPowder,dustAfterShake,shakeMagnitude,shakeDetector,snowEnabled,SNOW_DEFAULTS,snowBridge,SCROLL_SETTLE_MS,SNOW_REBUILD_MS,snowAccumulationGate,notebookRoof,cornerPowder,roofCling,snowSupport,snowRuns,driftDepth,releasedSnowCount,bridgeProfile,snowmanReactionFrame,snowmanBurialStrength,snowmanMound,SNOWMAN_HOLD_MS,SNOWMAN_RECOVER_MS,snowAnimationClock,continuousBridgeProfile} from "./christmasSnow.js";
test("snow only activates on Christmas dates and can be disabled",()=>{
 assert.equal(christmasDay("2026-12-25"),true);assert.equal(christmasDay("2026-12-24"),false);assert.equal(christmasDay("2026-12-26"),false);
 assert.equal(snowEnabled({getItem:()=>null}),true);assert.equal(snowEnabled({getItem:()=>"off"}),false);
});
test("powder deposition is bounded and decreases toward bottom",()=>{
 assert.equal(snowDepth(0,600),12);assert.ok(snowDepth(300,600)<12);assert.equal(snowDepth(600,600),12*.55);
 const pile=new Float32Array(9);for(let i=0;i<100;i++)addPowder(pile,4,2,8);
 assert.equal(pile[4],8);assert.equal(pile[0],0);assert.ok(pile.every(v=>v<=8));
 dustAfterShake(pile);assert.ok(Math.abs(pile[4]-.8)<1e-5);assert.equal(pile[0],0);assert.ok(pile.every(v=>v>=0));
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

test("selected tab roof follows full page width and only the selected raised tab",()=>{
 const page={left:0,right:360},tab={left:72,right:140,top:20,bottom:60};
 const r=notebookRoof(page,tab);
 assert.deepEqual(r.segments,[{part:"left",x:0,y:60,width:72},{part:"top",x:72,y:20,width:68},{part:"right",x:140,y:60,width:220}]);
 assert.equal(r.segments.reduce((n,p)=>n+p.width,0),360);
 assert.deepEqual(notebookRoof(page,{...tab,left:0,right:68}).segments.map(p=>p.part),["top","right"]);
 assert.deepEqual(notebookRoof(page,{...tab,left:292,right:360}).segments.map(p=>p.part),["left","top"]);
 assert.equal(notebookRoof(page,{...tab,right:72}),null);
 assert.ok(cornerPowder(6,0,60)>cornerPowder(6,30,60));
 assert.equal(cornerPowder(6,30,60),6);
 assert.equal(cornerPowder(0,0,60),0);
 assert.ok(roofCling(12)<=2.8);
});

test("snow follows rounded shoulders and only paints locally occupied runs",()=>{
 assert.equal(snowSupport(0,48,14,14),14);
 assert.equal(snowSupport(14,48,14,14),0);
 assert.equal(snowSupport(24,48,14,14),0);
 assert.equal(snowSupport(48,48,14,14),14);
 assert.ok(snowSupport(5,48,18,18)>snowSupport(5,48,8,8));
 assert.equal(snowSupport(0,48,0,0),0);
 assert.deepEqual(snowRuns([0,0,1,.4,0,0,2,0]),[[2,3],[6,6]]);
 assert.deepEqual(snowRuns([0,.1,0]),[]);
 assert.deepEqual(snowRuns([1,1,1]),[[0,2]]);
});
test("tab foot drifts rise only where snow is present and shaking releases local snow",()=>{
 assert.equal(driftDepth(0,0),0);
 assert.ok(driftDepth(4,0)>driftDepth(4,8));
 assert.equal(driftDepth(4,20),4);
 assert.equal(releasedSnowCount(0,0,3),0);
 assert.ok(releasedSnowCount(8,.8,3)>releasedSnowCount(2,.2,3));
 const pile=new Float32Array([0,2,8]);dustAfterShake(pile);
 assert.equal(pile[0],0);assert.ok(Math.abs(pile[2]-.8)<1e-6);
});

test("snow lips must actually touch before bridging, then U-shaped sag fills progressively",()=>{
 assert.equal(bridgeProfile(6,3,3,0,0).joined,false);
 assert.equal(bridgeProfile(6,7,7,0,20).joined,false);
 assert.equal(bridgeProfile(6,10,0,0,0).joined,false);
 const early=bridgeProfile(6,5,5,0,0),mid=bridgeProfile(6,7,7,0,0),full=bridgeProfile(6,10,10,0,0);
 assert.ok(early.joined&&early.sag>0);
 assert.ok(mid.joined&&mid.sag<early.sag&&mid.fill>early.fill);
 assert.ok(full.joined&&full.sag===0&&full.fill===1);
 assert.ok(early.thickness<full.thickness);
 assert.equal(bridgeProfile(14,20,20,0,0).joined,false);
});

test("snowman remains buried throughout even a very long heavy snowfall",()=>{
 for(const elapsed of [550,1850,5000,20000]){
  const frame=snowmanReactionFrame(elapsed,Infinity,1);
  assert.equal(frame.burial,1);assert.equal(frame.recovering,false);assert.equal(frame.shiver,0);
 }
});
test("snowman blinks three times after the shower, then shakes off gradually",()=>{
 const frame=hold=>snowmanReactionFrame(5000+hold,hold,1);
 for(const hold of [350,950,1550]){assert.equal(frame(hold).blink,true);assert.equal(frame(hold).burial,1);}
 for(const hold of [0,600,1200,1800,2199]){assert.equal(frame(hold).blink,false);assert.equal(frame(hold).recovering,false);assert.equal(frame(hold).burial,1);}
 assert.equal(frame(2200).recovering,true);
 assert.ok(frame(2600).burial>0&&frame(2600).burial<1);
 assert.equal(frame(SNOWMAN_HOLD_MS+SNOWMAN_RECOVER_MS).done,true);assert.equal(frame(SNOWMAN_HOLD_MS+SNOWMAN_RECOVER_MS).burial,0);
});
test("short showers cannot cut the burial or startled hold short",()=>{
 assert.equal(snowmanReactionFrame(300,300,1).recovering,false);
 assert.equal(snowmanReactionFrame(2300,2300,1).recovering,false);
 assert.equal(snowmanReactionFrame(2750,2750,1).recovering,true);
 assert.equal(snowmanReactionFrame(10000,Infinity,1).recovering,false);
 assert.equal(snowmanReactionFrame(Infinity,Infinity,1).done,true);
});

test("snow rebuild waits four seconds after shake or final scroll and never settles during a drag",()=>{
 const g=snowAccumulationGate();assert.equal(SNOW_REBUILD_MS,4000);assert.equal(g.canSettle(0),true);
 g.pause(100);assert.equal(g.canSettle(4099),false);assert.equal(g.canSettle(4100),true);
 g.begin(1);g.pause(5000);assert.equal(g.canSettle(10000),false);g.begin(2);g.end(1,11000);assert.equal(g.canSettle(16000),false);g.end(2,16000);g.pause(16500);assert.equal(g.canSettle(20499),false);assert.equal(g.canSettle(20500),true);
 g.end(99,22000);assert.equal(g.canSettle(22000),true);g.begin(3);g.clear(23000);assert.equal(g.canSettle(26999),false);assert.equal(g.canSettle(27000),true);
});

test("twenty seconds of actual accumulation yields a larger round mound proportional to available snow",()=>{
 assert.equal(snowmanBurialStrength(0,20000),0);
 assert.ok(snowmanBurialStrength(300,20000)>snowmanBurialStrength(300,1000));
 assert.equal(snowmanBurialStrength(300,20000),1);
 assert.ok(snowmanBurialStrength(100,20000)<1);
 const full=snowmanMound(1),half=snowmanMound(.5);
 assert.ok(full.height>35&&full.reach>19);
 assert.ok(half.height<full.height&&half.reach<full.reach);
 assert.deepEqual(snowmanMound(0),{reach:0,height:0});
});
test("long shake progressively removes the mound after the heavy snowfall and blinking pause",()=>{
 assert.equal(snowmanReactionFrame(40000,Infinity,1).progress,0);
 assert.equal(SNOWMAN_RECOVER_MS,1350);
 const frames=[0,200,600,1000,1300].map(ms=>snowmanReactionFrame(30000,SNOWMAN_HOLD_MS+ms,1));
 for(let i=1;i<frames.length;i++)assert.ok(frames[i].burial<frames[i-1].burial);
 assert.equal(snowmanReactionFrame(30000,SNOWMAN_HOLD_MS+SNOWMAN_RECOVER_MS,1).burial,0);
});

test("modal pause freezes animation time, including recovery and accumulation deadlines",()=>{
 const c=snowAnimationClock();assert.equal(c.sample(100,false),0);assert.equal(c.sample(200,false),100);
 assert.equal(c.sample(250,true),100);assert.equal(c.sample(10000,true),100);assert.equal(c.now(15000),100);
 assert.equal(c.sample(20000,false),100);assert.equal(c.sample(20100,false),200);
});
test("continuous roof fills even when capped edge snow is shallow",()=>{
 const initial=continuousBridgeProfile(10,3,3,5,5,6,6,0,0);
 const full=continuousBridgeProfile(10,3,3,5,5,6,6,13,1);
 assert.equal(initial.joined,false);assert.ok(full.joined);assert.equal(full.fill,1);assert.equal(full.sag,0);assert.ok(full.thickness>0);
 assert.equal(continuousBridgeProfile(10,0,0,5,5,0,6,14,1).joined,false);
 assert.equal(continuousBridgeProfile(15,3,3,5,5,6,6,14,1).joined,false);
});
