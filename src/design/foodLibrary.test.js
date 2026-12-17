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

import {MEAL_ICONS,MEAL_CHOICES,MEAL_ICON_GROUPS} from "./mealIcons.js";
import {namedMealComponents,MEALS} from "./foodLibrary.js";
test("all approved meal icons have distinct vector paths and preserve existing ids",()=>{
 const approved="cereal toast pancakes breakfast sandwich soup salad potato burger burrito pasta lasagne pizza curry chilli risotto stirfry roast fishchips chips roastveg hummus garlicbread popcorn crisps proteinbar cake biscuits icecream chocolate crumble pudding smoothie".split(" ");
 for(const id of [...approved,"wrap","porridge","dessert"])assert.ok(MEAL_ICONS[id]?.path,id);
 assert.equal(new Set(MEAL_CHOICES.map(([id])=>id)).size,MEAL_CHOICES.length);
 assert.equal(new Set(Object.values(MEAL_ICONS).map(g=>g.path)).size,Object.keys(MEAL_ICONS).length);
 assert.ok(MEAL_ICON_GROUPS.find(([g])=>g==="Snacks and desserts")[1].some(([id])=>id==="smoothie"));
 assert.deepEqual(MEALS,MEAL_CHOICES);
});
test("named curry and naan share a single meal without assuming ingredients",()=>{
 const meal=namedMealComponents({icon:"curry",name:" Lentil curry "},[{icon:"toast",name:"Naan"}]);
 assert.deepEqual(meal,{iconId:"curry",components:[{iconId:"curry",name:"Lentil curry",role:"main"},{iconId:"toast",name:"Naan",role:"side"}],description:"Lentil curry + Naan"});
 assert.throws(()=>namedMealComponents({icon:"invalid",name:"Meal"}));
 assert.throws(()=>namedMealComponents({icon:"curry",name:"Curry"},[{icon:"toast",name:" "}]));
 assert.equal(namedMealComponents({icon:"smoothie",name:"Berry smoothie"}).components.length,1);
 const composer=readFileSync(new URL("./MealComposer.jsx",import.meta.url),"utf8");
 parse(composer,{sourceType:"module",plugins:["jsx"]});
 assert.match(composer,/className="ft-fd-choice"/);
});

import {logPortions,reviseMealLog,presetFromLog,dayNutrition} from "./foodLibrary.js";
test("meal contributions can be corrected once and reused without double counting",()=>{
 const day="2026-12-17",old={id:"meal",day,kind:"meal",iconId:"toast",note:"Avocado toast",ingredients:[{group:"grains",portions:2}]};
 const rows=reviseMealLog([old],"meal",day,{grains:1,fruit:0.5,spices:0.25},{kcal:300,protein:8});
 assert.deepEqual(logPortions(rows[0]),{grains:1,fruit:0.5,spices:0.25});assert.equal(old.ingredients[0].portions,2);
 assert.deepEqual(groupTotals(rows,day,day),{grains:1,fruit:0.5,spices:0.25});
 const p=presetFromLog(rows[0],"preset","Avocado toast");const snap=mealSnapshot(p,[],2);
 assert.deepEqual(snap.portions,{grains:2,fruit:1,spices:0.5});assert.deepEqual(snap.nutrition,{kcal:600,protein:16});assert.equal(snap.iconId,"toast");
 assert.throws(()=>reviseMealLog(rows,"meal",day,{grains:-1},{}));
 const drink={id:"drink",day,kind:"drink",drinkKey:"coffee",ml:250,kcal:0},unknown={id:"unknown",day,kind:"snack"};
 assert.deepEqual(dayNutrition([...rows,drink,unknown],day),{amounts:{kcal:300,protein:8},counts:{kcal:2,protein:1},entries:3});
 assert.equal(groupTotals([...rows,drink],day,day).beverages,1);
});
test("daily food panel opens overview with add, portion chips, editable contributions and independent imported totals",()=>{
 const panel=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8"),controls=readFileSync(new URL("./DailyLogControls.jsx",import.meta.url),"utf8");
 parse(panel,{sourceType:"module",plugins:["jsx"]});
 assert.match(controls,/<DailyFoodOverview/);assert.match(panel,/aria-label="Daily food overview"/);assert.match(panel,/<PortionChips/);assert.match(panel,/Save meal and new preset/);assert.match(panel,/dailyNutrition\(crono\)/);
});
