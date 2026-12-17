import test from "node:test";import assert from "node:assert/strict";
import {defaultLibrary,mealSnapshot,groupTotals,collectionStart,toggleMember,dailyDozen} from "./foodLibrary.js";
test("optional animal groups are hidden but targets remain configurable",()=>{assert.equal(defaultLibrary().visible.includes("fish"),false);assert.equal(dailyDozen().targets.beans,3);assert.equal(toggleMember(["fish"],"fish").length,0)});
test("a recipe snapshot scales portions and keeps ingredient classification",()=>{const m=mealSnapshot({id:"p",name:"Curry",icon:"curry",ingredients:[{id:"i",portions:2}]},[{id:"i",name:"Lentils",amount:100,unit:"g",group:"beans"}],.5);assert.equal(m.ingredients[0].amount,100);assert.equal(groupTotals([{day:"2026-12-17",...m}],"2026-12-17","2026-12-17").beans,1);assert.equal(collectionStart("2026-12-17","week"),"2026-12-14")});

import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
test("food icon and library panel compile as valid JSX",()=>{for(const path of ["FoodIcon.jsx","FoodLibraryPanel.jsx","QuickFoodDrink.jsx","CalendarAddMenu.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]})});

test("food selection tiles have large icons and comfortable touch targets",()=>{
 const css=readFileSync(new URL("./QuickFoodDrink.css",import.meta.url),"utf8");
 const panel=readFileSync(new URL("./FoodLibraryPanel.jsx",import.meta.url),"utf8");
 assert.match(css,/\.ft-food-drink \.ft-fd-choice\{[^}]*min-height:max\(64px/);
 assert.match(css,/\.ft-food-drink \.ft-drink-preset\{[^}]*min-height:max\(64px/);
 assert.match(panel,/className="ft-fd-choice"/);assert.match(panel,/width=\{42\}/);
});

test("the shared consumption time is passed to drinks, foods and library meals",()=>{
 const food=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8"),panel=readFileSync(new URL("./FoodLibraryPanel.jsx",import.meta.url),"utf8");
 assert.match(food,/time=foodTime/);assert.match(food,/time:foodTime/);assert.match(food,/consumptionTime=\{foodTime\}/);assert.match(panel,/consumptionTime\?\?localLogTime/);
});
