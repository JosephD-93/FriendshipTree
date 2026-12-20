import test from "node:test";
import assert from "node:assert/strict";
import {dailyFoodEntries} from "./dailyFoodEntries.js";
const day="2026-12-17";
test("dragged food and drink logs project onto the selected day and exact local time",()=>{
 const meal={id:"a",kind:"meal",day,time:"08:15",note:"Toast",timestamp:1};
 const tea={id:"b",kind:"drink",day,time:"09:30",type:"Tea",ml:250,timestamp:2};
 const rows=dailyFoodEntries(day,[],[meal,tea,{...meal,id:"c",day:"2026-12-16"},{...meal,id:"d",kind:"mood"}]);
 assert.deepEqual(rows.map(r=>[r.time,r.description,r.entryType]),[["08:15","Toast","food"],["09:30","Tea · 250 ml","drink"]]);
 assert.deepEqual(dailyFoodEntries(day,[],[]),[]);
});
test("preserves original diary and avoids duplicate ids without modifying sources",()=>{
 const existing=[{id:"a",date:day,description:"Meal",cooked:true}];
 const logs=[{id:"a",day,kind:"meal",time:"08:15",note:"Duplicate"},{id:"b",day,kind:"snack",time:"bad"}];
 assert.deepEqual(dailyFoodEntries(day,existing,logs),existing);
 assert.equal(existing.length,1);
});

import {changeFoodLogTime,removeFoodLog} from "./drinkPresets.js";
test("daily timeline refreshes after time correction and deletion",()=>{
 const now=new Date(2026,11,17,17,40),rows=[{id:"coffee",kind:"drink",day,time:"17:40",timestamp:+now,type:"Coffee",ml:250,drinkKey:"coffee",drinkSize:1}];
 const changed=changeFoodLogTime(rows,"coffee",day,"11:00",now);
 assert.equal(dailyFoodEntries(day,[],changed)[0].time,"11:00");
 assert.equal(dailyFoodEntries(day,[],changed)[0].drinkKey,"coffee");
 assert.deepEqual(dailyFoodEntries(day,[],removeFoodLog(changed,"coffee",day)),[]);
});

test("composed meal remains one timeline entry with individual side names and icons",()=>{
 const components=[{iconId:"curry",name:"Lentil curry",role:"main"},{iconId:"toast",name:"Naan",role:"side"}];
 const rows=dailyFoodEntries(day,[],[{id:"m",kind:"meal",day,time:"11:00",timestamp:1,note:"Lentil curry + Naan",iconId:"curry",components}]);
 assert.equal(rows.length,1);assert.equal(rows[0].iconId,"curry");assert.deepEqual(rows[0].components,components);
});

import {consumptionMinute,compareConsumption,foodMarkerGroups} from "./dailyFoodEntries.js";
test("consumption order ignores save timestamp and combines legacy and quick entries",()=>{
 const coffee={id:"coffee",kind:"drink",day,time:"11:00",timestamp:+new Date(2026,11,17,21,17),type:"Coffee"};
 const pizza={id:"pizza",kind:"meal",day,time:"19:00",timestamp:1,note:"Pizza"};
 const water={id:"water",kind:"drink",day,time:"08:30",timestamp:2,type:"Water"};
 const legacy={id:"old",date:day,time:"12:00",description:"Lunch"};
 const rows=dailyFoodEntries(day,[legacy],[coffee,pizza,water]);
 assert.deepEqual(rows.map(r=>r.id),["water","coffee","old","pizza"]);
 assert.equal(consumptionMinute(coffee),660);
 assert.equal(consumptionMinute({...coffee,time:""}),null);
 assert.equal(compareConsumption(coffee,pizza)<0,true);
});
test("coffee water and pizza at 21:17 remain independently visible; overflow keeps all records",()=>{
 const logs=[{id:"coffee",kind:"drink",type:"Coffee",drinkKey:"coffee",drinkSize:2},{id:"water",kind:"drink",type:"Water",drinkKey:"water",drinkSize:1},{id:"pizza",kind:"meal",note:"Pizza",iconId:"pizza"}].map(r=>({...r,day,time:"21:17",timestamp:1}));
 const at=m=>m*52/60;
 const rows=dailyFoodEntries(day,[],logs);
 const groups=foodMarkerGroups(rows,at,0,1248);
 assert.equal(groups.length,1);assert.equal(groups[0].slots,3);assert.equal(groups[0].items.length,3);
 assert.equal(groups[0].items.filter(x=>x.entry.entryType==="drink").length,2);
 const overflow=foodMarkerGroups([...rows,{...rows[0],id:"extra"}],at,0,1248);
 assert.equal(overflow[0].slots,3);assert.equal(overflow[0].items.length,4);
 const early=foodMarkerGroups([{...rows[0],time:"02:00"}],m=>(m-360)*52/60,360,936);
 assert.equal(early.length,1);assert.equal(early[0].items[0].minute,120);
});
