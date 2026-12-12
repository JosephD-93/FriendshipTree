import {test} from "node:test";
import assert from "node:assert/strict";
import {BAND_NAMES,DIMENSIONS,BOUNDARIES,locate,gradientOpacity,EXAMPLE_POSITIONS} from "./balanceGeometry.js";
test("six bands and nine dimensions with all example positions",()=>{
  assert.equal(BAND_NAMES.length,6);assert.equal(DIMENSIONS.length,9);
  for(const [key] of DIMENSIONS)assert.ok(Number.isFinite(EXAMPLE_POSITIONS[key]));
});
test("continuous radii without snapping",()=>{
  for(let tier=0;tier<6;tier++){const a=locate(tier+.1,0),b=locate(tier+.7,0);assert.equal(a.tier,tier);assert.equal(b.tier,tier);assert.ok(b.radius>a.radius);}
  assert.equal(locate(6,0).tier,5);assert.equal(locate(3,0).radius,BOUNDARIES[3]);
});
test("gradient is zero outside Good and Great and peaks at boundary",()=>{
  assert.equal(gradientOpacity(BOUNDARIES[2]),0);
  assert.equal(gradientOpacity(BOUNDARIES[3]),1);
  assert.equal(gradientOpacity(BOUNDARIES[4]),0);
  for(let i=0;i<=22;i++)assert.ok(Math.abs(gradientOpacity(BOUNDARIES[3]-i)-gradientOpacity(BOUNDARIES[3]+i))<1e-12);
  assert.equal(gradientOpacity(48),0);assert.equal(gradientOpacity(136),0);
});
test("missing and invalid data never becomes a fabricated score",()=>{
  for(const invalid of [undefined,null,NaN,Infinity,-1,7,"3"])assert.equal(locate(invalid,0),null);
});

import {liveBalance,OVER_FOCUS_THRESHOLD,OUTER_LOAD} from "./balanceGeometry.js";
import {readFileSync} from "node:fs";
const sample=(health=1,weeklyScore=10,weeklyTarget=10)=>Object.fromEntries(DIMENSIONS.map(([key])=>[key,{health,weeklyScore,weeklyTarget}]));
test("perfect balance is 100 and all points sit at the ideal gradient peak",()=>{
 const result=liveBalance(sample());
 assert.equal(result.score,100);
 assert.ok(Object.values(result.positions).every(v=>v===3));
});
test("below-ideal health moves continuously inward; over-focus moves continuously outward",()=>{
 assert.equal(liveBalance(sample(0)).positions.social,0);
 assert.equal(liveBalance(sample(.5)).positions.social,1.5);
 const a=liveBalance(sample(1,10*OVER_FOCUS_THRESHOLD)),b=liveBalance(sample(1,10*(OVER_FOCUS_THRESHOLD+.01)));
 assert.equal(a.positions.social,3);
 assert.ok(b.positions.social>3&&b.positions.social<3.1);
 const far=liveBalance(sample(1,OUTER_LOAD*10));
 assert.equal(far.positions.social,6);assert.ok(far.score<100);
});
test("preserves prior overall score calculation and does not mutate dimension data",()=>{
 const d=sample(.72,20,10),before=JSON.stringify(d);
 d.social={health:1,weeklyScore:10,weeklyTarget:10};
 const expected=Math.round((8*(72-(2-1.75)*14)+100)/9);
 assert.equal(liveBalance(d).score,expected);
 const snapshot=JSON.stringify(d);liveBalance(d);assert.equal(JSON.stringify(d),snapshot);
});
test("missing health is not rendered as a fake score and invalid targets never divide by zero",()=>{
 const d=sample();delete d.social;
 const result=liveBalance(d);assert.equal(result.score,null);assert.equal(result.positions.social,undefined);
 assert.equal(liveBalance(sample(1,10,0)).positions.social,3);
});
test("live Overview mounts the same wheel as Studio and retains category navigation",()=>{
 const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
 assert.match(read("../App.jsx"),/React.createElement\(LiveBalanceWheel,\{dimensions,onSelect:setActiveTab,palette\}\)/);
 assert.doesNotMatch(read("../App.jsx"),/function OverviewBalanceMap\(/);
 assert.match(read("./LiveBalanceWheel.jsx"),/liveBalance\(dimensions\)/);
 assert.match(read("./LiveBalanceWheel.jsx"),/<BalanceWheel[^>]+onSelect=\{onSelect\}/);
 assert.match(read("./AppearanceSettings.jsx"),/<BalanceWheel positions=/);
 assert.match(read("./BalanceWheel.jsx"),/onSelect\(d.key\)/);
 assert.match(read("./BalanceWheel.jsx"),/onKeyDown=/);
});
