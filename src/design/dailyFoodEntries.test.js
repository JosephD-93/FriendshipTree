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
