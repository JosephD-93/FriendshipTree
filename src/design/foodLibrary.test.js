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

import {convertNutrient,usdaProfile,openFoodProfile,calculateRecipe,parseIngredientLine,recipeFromStructuredData,makeRecipePreset} from "./recipeNutrition.js";
test("source nutrients preserve units and unknown values without guessing",()=>{
 const f=usdaProfile({fdcId:123,description:"Chickpeas, cooked",foodNutrients:[
 {nutrient:{id:1008,unitName:"KCAL"},amount:164},{nutrient:{id:1003,unitName:"G"},amount:8.86},{nutrient:{id:1093,unitName:"MG"},amount:7},
 {nutrient:{id:1178,unitName:"UG"},amount:0},{nutrient:{id:1109,unitName:"MG"},amount:null}]});
 assert.deepEqual(f.nutrients,{kcal:164,protein:8.86,sodium:7,b12:0});
 assert.equal(f.basis,"g");assert.equal(f.sourceId,"123");
 assert.equal(convertNutrient(0.002,"g","mg"),2);
 assert.ok(Math.abs(convertNutrient(418.4,"kJ","kcal")-100)<1e-10);
 assert.equal(convertNutrient(5,"IU","µg"),null);
 const off=openFoodProfile({code:"12345678",product_name:"Soy drink",nutriments:{"energy-kcal_100g":40,proteins_100g:3,calcium_100g:.12}});
 assert.deepEqual(off.nutrients,{kcal:40,protein:3,calcium:120});
 assert.equal(off.basis,null);
});
test("recipe total and serving scales exclude incomplete nutrients from daily totals",()=>{
 const a={id:"a",name:"Chickpeas",basis:"g",source:"USDA FoodData Central",sourceId:"1",nutrients:{kcal:164,protein:8.86,iron:2.89}};
 const b={id:"b",name:"Rice",basis:"g",source:"USDA FoodData Central",sourceId:"2",nutrients:{kcal:130,protein:2.7}};
 const rows=[{name:"Chickpeas",amount:200,unit:"g",profile:a},{name:"Rice",amount:100,unit:"g",profile:b}];
 const result=calculateRecipe(rows,2);assert.equal(result.perServing.kcal,229);
 assert.ok(Math.abs(result.perServing.protein-10.21)<1e-8);
 assert.equal(result.perServing.iron,undefined);assert.equal(result.partial.iron,2.89);
 const preset=makeRecipePreset({id:"p",name:"Chickpeas and rice",icon:"curry",rows,servings:2,portions:{beans:1}});
 const snap=mealSnapshot(preset,[],.5);
 assert.equal(snap.nutrition.kcal,114.5);assert.deepEqual(snap.portions,{beans:.5});
 assert.equal(snap.recipeReference.sources[0].amount,50);assert.equal(snap.recipeReference.servingsEaten,.5);
 assert.equal(dayNutrition([{...snap,day:"2026-12-17"}],"2026-12-17").amounts.iron,undefined);
 const mismatched=calculateRecipe([{...rows[0],unit:"ml"},rows[1]],2);assert.deepEqual(mismatched.missing,["Chickpeas"]);assert.equal(mismatched.perServing.kcal,undefined);
 assert.throws(()=>calculateRecipe([{...rows[0],amount:""}],1));
});
test("import only explicit mass and volume; leave household measures for confirmation",()=>{
 assert.equal(parseIngredientLine("200 g flour").amount,200);
 assert.equal(parseIngredientLine("1/2 kg flour").amount,500);
 assert.equal(parseIngredientLine("1 1/2 kg flour").amount,1500);
 assert.equal(parseIngredientLine("1 tsp oregano").amount,"");
 assert.equal(parseIngredientLine("1 cup flour").amount,"");
 assert.equal(parseIngredientLine("250 ml milk").unit,"ml");
 const recipe=recipeFromStructuredData({"@graph":[{"@type":"Recipe",name:"Pizza",recipeIngredient:["200 g flour","1 tsp oregano"],recipeYield:"2 servings"}]});
 assert.equal(recipe.name,"Pizza");assert.equal(recipe.rows.length,2);assert.equal(recipe.yieldText,"2 servings");
 assert.equal(recipeFromStructuredData({"@type":"Article"}),null);
 const builder=readFileSync(new URL("./RecipeBuilder.jsx",import.meta.url),"utf8");
 parse(builder,{sourceType:"module",plugins:["jsx"]});
 assert.match(builder,/Search USDA/);assert.match(builder,/Open Food Facts/);
});

import {NUTRITION_ROUNDING,roundNutrient,macroShares,nutrientDisplay} from "./nutritionDisplay.js";
test("nutrition display uses agreed rounding without changing real macro proportions",()=>{
 assert.deepEqual(NUTRITION_ROUNDING,{kcal:10,protein:2,carbs:5,fat:2,fiber:2,percent:2});
 const amounts={protein:23.1,carbs:37.8,fat:11.3};const shares=macroShares(amounts);
 assert.equal(roundNutrient(2137,"kcal"),2140);assert.equal(roundNutrient(23.1,"protein"),24);assert.equal(roundNutrient(37.8,"carbs"),40);assert.equal(roundNutrient(11.3,"fat"),12);assert.equal(roundNutrient(7.4,"fiber"),8);assert.equal(roundNutrient(31.2,"percent"),32);
 assert.ok(Math.abs(shares.reduce((sum,r)=>sum+r.percent,0)-100)<1e-10);assert.equal(amounts.protein,23.1);assert.equal(macroShares({protein:10,carbs:12}),null);
 assert.equal(nutrientDisplay(undefined,"protein","g"),"—");assert.equal(nutrientDisplay(23.1,"protein","g",{}, {estimated:true}),"≈ 24 g");
 assert.equal(roundNutrient(23.1,"protein",{protein:5}),25);
});
test("confirmed equivalent fills only missing values, tracks estimated nutrients through serving and day totals",()=>{
 const direct={id:"product",name:"Beans",basis:"g",nutrients:{protein:7,iron:0}};
 const equivalent={id:"generic",name:"Cooked beans",basis:"g",nutrients:{protein:10,iron:3,fiber:6}};
 const rows=[{name:"Beans",amount:200,unit:"g",profile:direct,equivalent}];
 const result=calculateRecipe(rows,2);assert.deepEqual(result.perServing,{protein:7,fiber:6,iron:0});assert.deepEqual(result.estimated,{fiber:1});
 const p=makeRecipePreset({id:"p",name:"Beans",icon:"meal",rows,servings:2});
 const snapshot=mealSnapshot(p,[],0.5);assert.equal(snapshot.nutrition.fiber,3);assert.deepEqual(snapshot.nutritionEstimated,["fiber"]);
 assert.deepEqual(dayNutrition([{...snapshot,day:"2026-12-18"}],"2026-12-18").estimated,{fiber:1});
 assert.equal(calculateRecipe([{...rows[0],equivalent:{...equivalent,basis:"ml"}}],2).perServing.fiber,undefined);
});
test("updated dashboard and compact recipe editor parse",()=>{
 for(const file of ["NutritionDashboard.jsx","DailyFoodOverview.jsx","RecipeBuilder.jsx","SymptomDaily.jsx","HealthVaultAccess.jsx","DailyReviewPanel.jsx"])parse(readFileSync(new URL("./"+file,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
 const panel=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8");assert.ok(panel.indexOf("<NutritionDashboard")<panel.indexOf("Meals, snacks"));
 const symptoms=readFileSync(new URL("./SymptomDaily.jsx",import.meta.url),"utf8");assert.match(symptoms,/function LockedSymptomRows\(\)/);assert.match(symptoms,/Unlock symptom records/);
});
