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

import {nutritionPreferences,roundNutrient,macroProportions,dashboardNutrition} from "./nutritionDisplay.js";
test("agreed nutrition display rounding does not alter raw amounts",()=>{
 const prefs=nutritionPreferences();
 assert.deepEqual(prefs.rounding,{kcal:10,protein:2,carbs:5,fat:2,fiber:2,percent:2});
 assert.deepEqual([["kcal",2137],["protein",101.5],["carbs",272.5],["fat",71.2],["fiber",31.1],["percent",19]].map(([k,v])=>roundNutrient(v,k,prefs.rounding)),[2140,102,275,72,32,20]);
 assert.equal(roundNutrient(null,"kcal"),null);
 assert.equal(nutritionPreferences({rounding:{kcal:7}}).rounding.kcal,10);
 assert.equal(nutritionPreferences({pins:["fiber","invalid","fiber"]}).pins.length,1);
 const macros=macroProportions({protein:{value:10},carbs:{value:20},fat:{value:10}});
 assert.ok(Math.abs(macros[0].percent-100*40/210)<1e-10);
});
test("confirmed equivalents fill only missing nutrients and remain marked after scaling",()=>{
 const direct={basis:"g",nutrients:{kcal:100,protein:0}},fallback={basis:"g",nutrients:{kcal:200,protein:9,iron:3}};
 const rows=[{name:"Beans",amount:100,unit:"g",profile:direct,equivalentProfile:fallback}];
 const calculation=calculateRecipe(rows,1);
 assert.deepEqual(calculation.perServing,{kcal:100,protein:0,iron:3});
 assert.deepEqual(calculation.estimated,{iron:1});
 const preset=makeRecipePreset({id:"p",name:"Beans",icon:"meal",rows,servings:1});
 const snap={...mealSnapshot(preset,[],.5),day:"2026-12-18"};
 const all=dashboardNutrition([snap],snap.day,true),known=dashboardNutrition([snap],snap.day,false);
 assert.equal(all.iron.value,1.5);assert.equal(all.iron.estimated,1);assert.equal(known.iron.value,null);assert.equal(known.kcal.value,50);
 const partial=dashboardNutrition([{day:snap.day,recipeReference:{partial:{fiber:2}}}],snap.day);
 assert.equal(partial.fiber.value,2);assert.equal(partial.fiber.partial,true);
});
test("nutrition dashboard and recipe editor compile and expose requested controls",()=>{
 for(const path of ["NutritionDashboard.jsx","RecipeBuilder.jsx","DailyFoodOverview.jsx","FoodLibraryPanel.jsx","QuickFoodDrink.jsx","SymptomDaily.jsx","HealthVaultAccess.jsx","DailyReviewPanel.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
 const overview=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8");
 const dashboard=overview.indexOf("<NutritionDashboard"),diary=overview.indexOf('aria-label="Food diary"');
 assert.ok(dashboard>=0&&diary>dashboard,"Nutrition dashboard must appear above the diary");
 const symptom=readFileSync(new URL("./SymptomDaily.jsx",import.meta.url),"utf8");
 assert.match(symptom,/function LockedSymptomPreview\(\)/);assert.match(symptom,/Unlock symptom records/);
});

test("saving a logged meal as a new preset retains estimate provenance",()=>{const log={id:"a",kind:"meal",note:"Beans",day:"2026-12-18",nutrition:{iron:3},recipeReference:{estimated:{iron:1},direct:{},partial:{}}};const p=presetFromLog(log,"new","Beans");const snap={...mealSnapshot(p,[],2),day:log.day};assert.equal(dashboardNutrition([snap],log.day).iron.value,6);assert.equal(dashboardNutrition([snap],log.day).iron.estimated,1);assert.equal(dashboardNutrition([snap],log.day,false).iron.value,null);});

import {foodEditorTime,initialFoodEditorTime} from "./drinkPresets.js";
test("food time rounds to ten minutes without choosing a future time or crossing midnight",()=>{const now=new Date(2026,11,18,18,7);assert.equal(foodEditorTime("18:07","2026-12-18",now),"18:00");assert.equal(foodEditorTime("12:16","2026-12-18",now),"12:20");assert.equal(foodEditorTime("23:58","2026-12-17",now),"23:50");assert.equal(foodEditorTime("bad","2026-12-18",now),"");});
test("food confirmation is at the top, category tabs and collection preview replace old controls",()=>{const food=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8"),meal=readFileSync(new URL("./MealComposer.jsx",import.meta.url),"utf8"),panel=readFileSync(new URL("./FoodLibraryPanel.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("./QuickFoodDrink.css",import.meta.url),"utf8");assert.match(food,/form=\{mealFormId\}/);assert.match(food,/aria-label="Food categories"/);assert.match(meal,/<form id=\{formId\}/);assert.doesNotMatch(meal,/width=\{36\} add/);assert.match(panel,/setCollection\(dailyDozen\(\)\)/);assert.match(css,/appearance:none;-webkit-appearance:none/);});

import {foodDiaryBlocks,moveFoodDiaryBlock,mealCategory} from "./dailyFoodEntries.js";
test("meal sections retain explicit categories and arrange standalone snacks and drinks by time",()=>{
 const day="2026-12-18",rows=[{id:"b",day,kind:"meal",mealCategory:"breakfast",time:"08:00"},{id:"s",day,kind:"snack",time:"10:00"},{id:"d",day,kind:"drink",time:"14:00"},{id:"u",day,kind:"meal",time:"13:00"}];
 const blocks=foodDiaryBlocks(rows.map(row=>({row,legacy:false})));
 assert.equal(mealCategory(rows[3]),"uncategorized");assert.deepEqual(blocks.map(b=>b.id),["section:breakfast","entry:s","section:lunch","section:uncategorized","entry:d","section:dinner"]);
 const updated=moveFoodDiaryBlock(rows,day,"d",blocks,"section:breakfast");assert.equal(updated.find(r=>r.id==="d").time,"14:00");
 assert.equal(foodDiaryBlocks(updated.map(row=>({row,legacy:false})))[0].id,"entry:d");
 assert.deepEqual(moveFoodDiaryBlock(rows,day,"b",blocks,"section:dinner"),rows);
});
test("food diary exposes category-specific selection and touch reorder handles",()=>{
 const source=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8");parse(source,{sourceType:"module",plugins:["jsx"]});
 assert.match(source,/mealCategory=\{adding\}/);assert.match(source,/onPointerDown=\{e=>startDrag\(e,block\)\}/);assert.match(source,/moveFoodDiaryBlock\(latest,day/);
});

test("breakfast lunch and dinner stay in that order even when logged late",()=>{
 const entries=[{id:"b",kind:"meal",mealCategory:"breakfast",time:"21:10"},{id:"l",kind:"meal",mealCategory:"lunch",time:"22:00"},{id:"d",kind:"meal",mealCategory:"dinner",time:"06:00"}].map(row=>({row,legacy:false}));
 assert.deepEqual(foodDiaryBlocks(entries).map(b=>b.category),["breakfast","lunch","dinner"]);
});
test("pinned metrics honour the chosen layout and retain incomplete-data placeholders and diary times",()=>{
 const dash=readFileSync(new URL("./NutritionDashboard.jsx",import.meta.url),"utf8"),overview=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8");
 parse(dash,{sourceType:"module",plugins:["jsx"]});assert.match(dash,/prefs\.pins\.slice\(0,layout\.count\)\.map/);assert.match(dash,/layout\.shape/);assert.match(dash,/layout\.arrangement/);assert.match(dash,/is-incomplete/);assert.match(dash,/strokeDasharray=\{!known\|\|partial/);assert.match(dash,/aria-label="Choose pinned metrics"/);assert.doesNotMatch(dash,/Macro proportions need/);assert.doesNotMatch(overview,/<small>\{consumptionLabel\(row\)\}<\/small>/);assert.match(overview,/Meal consumption time/);
});

test("food editor keeps drag time but does not assume a named meal was eaten at logging time",()=>{const now=new Date(2026,11,18,21,14),day="2026-12-18";assert.equal(initialFoodEditorTime("",day,"breakfast",now),"");assert.equal(initialFoodEditorTime("08:10",day,"breakfast",now),"08:10");assert.equal(initialFoodEditorTime("14:15",day,undefined,now),"14:20");assert.equal(initialFoodEditorTime("",day,"drink",now),"21:10");});

test("meal cards use components, known rounded nutrition and separate settings; import is hidden",()=>{
 const overview=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8"),dash=readFileSync(new URL("./NutritionDashboard.jsx",import.meta.url),"utf8");
 assert.match(overview,/row\.components\?\.length/);
 assert.match(overview,/<NutrientValue value=\{n\.value\} id=\{id\} unit=\{n\.unit\} rounding=\{prefs\.rounding\} estimated=\{!!n\.estimated\}/);
 const nutrientValue=readFileSync(new URL("./NutrientValue.jsx",import.meta.url),"utf8");
 assert.match(nutrientValue,/nutritionText\(value,id,"",rounding\)/);
 assert.match(nutrientValue,/estimated&&<sup[^>]*>\*<\/sup>/);
 assert.match(overview,/expanded\[block\.category\]!==false/);
 assert.match(overview,/<NutritionSettings/);
 assert.doesNotMatch(overview,/<CronometerHistory/);
 assert.match(dash,/export function NutritionSettings/);
 assert.match(dash,/aria-label="Choose pinned metrics" onClick=\{onSettings\}/);
});

import {savedIngredientMatches,savedIngredientPortions,labelNutritionProfile} from "./recipeNutrition.js";
test("saved ingredient matches require unique exact names or aliases and compatible units",()=>{const p={id:"a",name:"Chickpeas, cooked",aliases:["Chickpeas"],basis:"g",nutrients:{protein:8}},row={id:"x",name:"Chickpeas",unit:"g"};assert.equal(savedIngredientMatches([row],{a:p})[0].matchQuality,"equivalent");assert.deepEqual(savedIngredientMatches([row],{a:p,b:{...p,id:"b"}}),[]);assert.deepEqual(savedIngredientMatches([{...row,unit:"ml"}],{a:p}),[]);assert.deepEqual(savedIngredientMatches([{...row,profile:p}],{a:p}),[]);});
test("reused portions are measured recipe amounts per serving, not unit guesses",()=>{const r={name:"Toast",unit:"g",profile:{id:"a"}},presets=[{name:"Breakfast",recipe:{servings:2,rows:[{...r,amount:100}]}},{name:"Other",recipe:{servings:1,rows:[{...r,unit:"ml",amount:50}]}}];assert.deepEqual(savedIngredientPortions(r,presets),[{amount:50,unit:"g",source:"Breakfast"}]);});
test("manual package label retains missing nutrients and explicit basis",()=>{const p=labelNutritionProfile({id:"a",name:"Oat drink",basis:"ml",nutrients:{kcal:45,protein:0,fiber:""}});assert.deepEqual(p.nutrients,{kcal:45,protein:0});assert.equal(calculateRecipe([{name:p.name,amount:250,unit:"ml",profile:p}],1).perServing.kcal,112.5);assert.equal(calculateRecipe([{name:p.name,amount:250,unit:"g",profile:p}],1).missing.length,1);assert.throws(()=>labelNutritionProfile({id:"b",name:"Food",basis:"g",nutrients:{kcal:-1}}));});

import {combineReference,findMealModels,modelRows,fitCompositePortions,profileReference} from "./compositeNutrition.js";
import {calculateRecipe as calculateComposite,makeRecipePreset as makeCompositePreset} from "./recipeNutrition.js";
import {dashboardNutrition as compositeDashboard} from "./nutritionDisplay.js";
test("reported and published per-serving values override model values and remain distinct after logging",()=>{const rows=[{name:"Patty",amount:100,unit:"g",amountEstimated:true,profile:{basis:"g",nutrients:{kcal:200,potassium:300,protein:20}}},{name:"Bun",amount:50,unit:"g",amountEstimated:true,profile:{basis:"g",nutrients:{kcal:250,potassium:100,protein:9}}}];const reference={source:"Manufacturer",url:"https://example.com/food",quality:"published",values:{kcal:400}};const result=calculateComposite(rows,1,reference);assert.equal(result.perServing.kcal,400);assert.equal(result.perServing.potassium,350);assert.equal(result.estimated.kcal,undefined);assert.ok(result.estimated.potassium);assert.equal(result.perServing.b12,undefined);const preset=makeCompositePreset({id:"mc",name:"Model",icon:"burger",rows,servings:1,reference});const logged={day:"2026-12-21",...mealSnapshot(preset,[],.5)};assert.equal(logged.nutrition.kcal,200);assert.equal(logged.nutrition.potassium,175);assert.equal(compositeDashboard([logged],logged.day,false).potassium.value,null);assert.equal(compositeDashboard([logged],logged.day,false).kcal.value,200);assert.equal(logged.recipeReference.reference.quality,"published");assert.equal(calculateComposite([],1,{...reference,quality:"reported"}).estimated.kcal,1);});
test("composite fitting is bounded and marks quantities as estimates",()=>{const rows=[{name:"A",amount:100,unit:"g",profile:{basis:"g",nutrients:{kcal:100,protein:10}}},{name:"B",amount:100,unit:"g",profile:{basis:"g",nutrients:{kcal:300,protein:5}}}];const fitted=fitCompositePortions(rows,{values:{kcal:500,protein:18},quality:"reported"});assert.ok(fitted.after<=fitted.before);assert.ok(fitted.rows.every(r=>r.amount>=50&&r.amount<=160&&r.amountEstimated));assert.equal(findMealModels("McPlant").length,1);assert.ok(modelRows(findMealModels("McPlant")[0],()=>"id").every(r=>r.profile&&r.amountEstimated&&r.matchQuality==="equivalent"));assert.equal(profileReference({basis:"g",nutrients:{potassium:200}},50).values.potassium,100);});
test("nutrient displays use a superscript asterisk",()=>{const c=readFileSync(new URL("./NutrientValue.jsx",import.meta.url),"utf8");assert.match(c,/<sup[^>]*>\*<\/sup>/);for(const path of ["NutrientValue.jsx","RecipeBuilder.jsx","NutritionDashboard.jsx","DailyFoodOverview.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});});

import {rankIngredientCandidates} from "./compositeNutrition.js";
test("ingredient candidate ranking excludes incompatible units and unrelated foods",()=>{const mk=(name,basis="g")=>({name,basis,nutrients:{kcal:20}});assert.deepEqual(rankIngredientCandidates("lettuce raw",[mk("Tomato sauce"),mk("Lettuce raw"),mk("Lettuce raw","ml")]).map(p=>p.name),["Lettuce raw"])});

test("food picker uses direct recipe navigation and shared confirmation",()=>{const picker=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8"),builder=readFileSync(new URL("./RecipeBuilder.jsx",import.meta.url),"utf8"),overview=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8");assert.match(picker,/mode==="recipe"\?<RecipeBuilder/);assert.match(picker,/form=\{recipeFormId\}/);assert.match(picker,/aria-label="Confirm saved meal"/);assert.match(picker,/aria-label="Search foods"/);assert.match(builder,/<form id=\{formId\}/);assert.match(builder,/onValidityChange\?\.\(ready\)/);assert.match(builder,/aria-label="About nutrient values"/);assert.match(overview,/aria-label="Food-group tracking"/);for(const path of ["QuickFoodDrink.jsx","RecipeBuilder.jsx","FoodLibraryPanel.jsx","NutritionDashboard.jsx","DailyFoodOverview.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});});

import {hydrateIngredientRows,LOCAL_NUTRITION_PROFILES,UK_FRIES_MODELS} from "./nutritionSeed.js";
test("McPlant local equivalents populate micronutrients immediately and preserve incomplete coverage",()=>{
 const model=findMealModels("McPlant")[0],rows=modelRows(model,()=>"id"),out=calculateRecipe(rows,1,model.reference);
 assert.equal(rows.length,10);assert.equal(out.coverage.potassium,10);assert.ok(out.perServing.potassium>0);assert.ok(out.estimated.potassium);assert.equal(out.perServing.kcal,426);
 assert.ok(out.partial.magnesium>0);assert.ok(out.coverage.magnesium<10);assert.equal(out.perServing.magnesium,undefined);
 assert.equal(out.perServing.b12,undefined);
 const legacy=rows.map(r=>({...r,profile:null,equivalentProfile:null}));assert.ok(hydrateIngredientRows(legacy).every(r=>r.profile));
 const user={basis:"g",id:"user",nutrients:{potassium:999}};assert.equal(hydrateIngredientRows([{...legacy[0],profile:user}])[0].profile,user);
 assert.equal(hydrateIngredientRows([{name:"Unknown sauce",unit:"g",amount:10}])[0].profile,undefined);
 assert.ok(LOCAL_NUTRITION_PROFILES.every(p=>p.source==="USDA FoodData Central"?/^https:\/\/fdc\.nal\.usda\.gov\//.test(p.url):p.source==="Manufacturer label"?/^https:\/\/(www\.betternaturetempeh\.co|www\.organicorealfoods\.com)\//.test(p.url):p.id==="reference:unsweetened-soy-drink"&&p.source==="Manufacturer label equivalent"&&p.url==="https://www.alpro.com/en-gb/products/drinks/soya-no-sugars"&&p.basis==="ml"&&["calcium","b12","vitaminD","b2","iodine"].every(k=>!Object.hasOwn(p.nutrients,k))));
});
test("UK fries portions use UK published macros and US equivalents only for remaining nutrients",()=>{
 const models=findMealModels("McDonalds fries");assert.equal(models.length,3);
 const m=UK_FRIES_MODELS[1],out=calculateRecipe(modelRows(m),1,m.reference);
 assert.ok(Math.abs(out.perServing.kcal-296*1.14)<1e-8);assert.ok(Math.abs(out.perServing.potassium-596*1.14)<1e-8);assert.ok(out.estimated.potassium);
 assert.equal(out.estimated.kcal,undefined);assert.equal(out.quality.kcal,"published");assert.equal(out.perServing.vitaminD,undefined);
});

import {EXTRA_NUTRIENTS,NUTRIENT_GROUPS,targetProgress} from "./nutrientGroups.js";
test("extended nutrient fields are preserved and missing values never create target progress",()=>{const profile=usdaProfile({fdcId:999,description:"Test",foodNutrients:[{nutrientId:1082,unitName:"g",value:1.2},{nutrientId:1404,unitName:"g",value:.8},{nutrientId:1214,unitName:"g",value:.4},{nutrientId:1051,unitName:"g",value:60}]});assert.equal(profile.nutrients.solubleFiber,1.2);assert.equal(profile.nutrients.ala,.8);assert.equal(profile.nutrients.lysine,.4);assert.equal(profile.nutrients.water,60);assert.equal(profile.nutrients.phytate,undefined);const p=makeRecipePreset({id:"extended",name:"Extended",icon:"meal",rows:[{name:"Test",amount:50,unit:"g",profile}],servings:1,reference:{quality:"reported",values:{oxalate:4}}});const log={...mealSnapshot(p,[],2),day:"2026-12-21"};assert.equal(log.nutrition.ala,.8);assert.equal(dashboardNutrition([log],log.day).oxalate.value,8);assert.equal(targetProgress(null,100),null);assert.equal(targetProgress(20,null),null);assert.deepEqual(targetProgress(150,100),{percent:150,fill:100});assert.deepEqual(nutritionPreferences({targets:{potassium:3500,invalid:10,iron:0}}).targets,{potassium:3500});assert.equal(new Set(NUTRIENT_GROUPS.flatMap(x=>x[1])).size,NUTRIENT_GROUPS.flatMap(x=>x[1]).length);assert.ok(EXTRA_NUTRIENTS.every(([id])=>NUTRIENT_GROUPS.some(g=>g[1].includes(id))));});
test("nutrition panels use grouped details, configurable targets and a separate scroll body",()=>{for(const path of ["NutritionBreakdown.jsx","NutritionDashboard.jsx","RecipeBuilder.jsx","QuickFoodDrink.jsx","NutrientValue.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});const picker=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8");assert.ok(picker.indexOf("</header>")<picker.indexOf('className="ft-fd-scroll-body"'));assert.match(readFileSync(new URL("./NutritionDashboard.jsx",import.meta.url),"utf8"),/Daily nutrient targets/);});

import {classifyFoodGroup,estimateFoodGroups,surveyComposition,compositionRows} from "./foodGroupEstimates.js";
import {localFoodChoices,foodQueryMatches,modelPreset,profilePreset} from "./foodSearchModel.js";
test("rough ingredient-based portions distinguish whole grains, refined grains, fruits, berries and unknown mixtures",()=>{const rows=[{name:"Strawberries",unit:"g",amount:80},{name:"Apples",unit:"g",amount:80},{name:"Lettuce",unit:"g",amount:40},{name:"Tomatoes",unit:"g",amount:40},{name:"Wholemeal bread",unit:"g",amount:40},{name:"Sesame burger bun",unit:"g",amount:50},{name:"Plant-based Beyond-style patty",unit:"g",amount:85},{name:"French fries",unit:"g",amount:114}];const g=estimateFoodGroups(rows,1);assert.equal(g.portions.berries,1);assert.equal(g.portions.fruit,1);assert.equal(g.portions.greens,.5);assert.equal(g.portions.vegetables,.5);assert.equal(g.portions.grains,1);assert.equal(g.portions.refined,1);assert.equal(g.portions.beans,undefined);assert.equal(g.unclassified.length,2);assert.equal(classifyFoodGroup("Apple juice"),null);assert.equal(estimateFoodGroups(rows,2).portions.fruit,.5);});
test("search results include local restaurant variants and saved profiles; preferred recipe retains group contributions",()=>{assert.equal(localFoodChoices("McDonalds fries").filter(x=>x.model).length,3);assert.ok(foodQueryMatches("McDonald's McPlant (UK)","mcdonalds mcplant")||foodQueryMatches("McDonald's McPlant (UK)","mcplant"));const p=modelPreset(findMealModels("McPlant")[0],()=>"model");assert.ok(p.portions.greens>0&&p.portions.vegetables>0);assert.equal(p.portions.beans,undefined);assert.equal(p.recipe.groupPortionsMode,"estimated");assert.equal(mealSnapshot(p,[],2).portions.greens,p.portions.greens*2);});
test("survey composition uses explicit ingredient weights and leaves unknown composition alone",()=>{const composition=surveyComposition([{ingredientDescription:"Apples",ingredientWeight:60},{ingredientDescription:"Strawberries",ingredientWeight:40}]);assert.equal(surveyComposition([{ingredientDescription:"Apples"}]).length,0);const profile={id:"test",name:"Fruit mix",source:"USDA FoodData Central",basis:"g",nutrients:{kcal:50},composition};const rows=compositionRows(profile,200,()=>"row");assert.equal(rows[0].amount,120);const p=profilePreset(profile,200,"g",()=>"p");assert.equal(p.nutrition.kcal,100);assert.equal(p.portions.fruit,1.5);assert.equal(p.portions.berries,1);assert.equal(p.recipe.rows.length,2);assert.throws(()=>profilePreset({...profile,basis:null},100,"",()=>"p"));});
test("food search stays inside picker and recipe keeps editable automatic portions",()=>{for(const path of ["FoodSearchChoices.jsx","QuickFoodDrink.jsx","RecipeBuilder.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});const picker=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8");assert.match(picker,/<FoodSearchChoices\b[^]*?\bquery=\{search\}/);assert.match(picker,/<FoodSearchChoices\b[^]*?\bbarcodeOpen=\{barcodeOpen\}/);const builder=readFileSync(new URL("./RecipeBuilder.jsx",import.meta.url),"utf8");assert.match(builder,/groupPortionsMode:manualGroups\?"manual":"estimated"/);});

import {mealAddContext} from "./dailyFoodEntries.js";
test("adding to an existing named meal inherits only an unambiguous consumption time",()=>{
 const blocks=rows=>foodDiaryBlocks(rows.map(row=>({row,legacy:false})));
 const a={id:"a",day:"2026-12-21",kind:"meal",mealCategory:"lunch",time:"15:20"};
 assert.deepEqual(mealAddContext(blocks([a]),"lunch"),{existing:true,time:"15:20"});
 assert.deepEqual(mealAddContext(blocks([a,{...a,id:"b"}]),"lunch"),{existing:true,time:"15:20"});
 assert.deepEqual(mealAddContext(blocks([a,{...a,id:"b",time:"15:40"}]),"lunch"),{existing:true,time:""});
 assert.deepEqual(mealAddContext(blocks([a,{...a,id:"b",time:""}]),"lunch"),{existing:true,time:""});
 assert.deepEqual(mealAddContext(blocks([a]),"dinner"),{existing:false,time:""});
 assert.deepEqual(mealAddContext(blocks([{...a,kind:"snack",mealCategory:"snack"}]),"snack"),{existing:false,time:""});
 const picker=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8");assert.match(picker,/"Add to "\+mealCategory/);assert.match(readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8"),/initialTime=\{mealAddContext\(blocks,adding\)\.time\}/);
});

import {nutrientCount,savedNutrientCount,servingChoices,consumedAmount,scaledSourceNutrients,profileChoice} from "./foodSearchModel.js";
test("food serving quantities multiply reference weights without changing the source portion",()=>{
 const p={name:"Hummus",id:"h",source:"USDA FoodData Central",basis:"g",nutrients:{kcal:200,protein:6},portionChoices:[{label:"tablespoon",grams:33.9}]};
 const portion=servingChoices(p,"g")[0];
 assert.equal(portion.amount,33.9);
 assert.ok(Math.abs(consumedAmount(portion,5,"")-169.5)<1e-8);
 assert.ok(Math.abs(consumedAmount(portion,.5,"")-16.95)<1e-8);
 assert.equal(consumedAmount(null,1,"125"),125);
 assert.equal(consumedAmount(portion,"",""),null);
 assert.equal(consumedAmount(portion,-1,""),null);
 assert.equal(consumedAmount(portion,10000,""),null);
 assert.equal(servingChoices(p,"ml").length,0);
 const amount=consumedAmount(portion,5,""),preset=profilePreset(p,amount,"g",()=>"p");
 assert.ok(Math.abs(preset.nutrition.kcal-339)<1e-8);
 assert.ok(Math.abs(scaledSourceNutrients(p,amount).protein.value-10.17)<1e-8);
 assert.equal(scaledSourceNutrients(p,amount).calcium.value,null);
});
test("reference completeness counts valid zero but not estimates, missing values or unsupported keys",()=>{
 assert.equal(nutrientCount({kcal:200,protein:6,iron:null,sodium:NaN,calcium:undefined,unknown:4}),2);
 assert.equal(nutrientCount({kcal:0,protein:6}),2);
 assert.equal(nutrientCount({kcal:200,protein:6},{protein:true}),1);
 assert.equal(profileChoice({id:"a",name:"A",nutrients:{kcal:200,protein:6}}).count,2);
 assert.equal(savedNutrientCount({nutrition:{kcal:200,protein:6},recipe:{estimated:{protein:true}}}),1);
});

import {PREPARED_COMPOSITIONS,preparedComposition,declaredIngredientComposition} from "./preparedFoodComposition.js";
test("generic prepared food assumptions balance serving weight and preserve source nutrients",()=>{
 for(const model of PREPARED_COMPOSITIONS)assert.equal(model.rows.reduce((n,r)=>n+r[1],0),100);
 const profile={id:"h",name:"Hummus, commercial",basis:"g",source:"USDA FoodData Central",nutrients:{kcal:200,protein:6}};
 const preset=profilePreset(profile,100,"g",()=>"p");
 assert.equal(preset.recipe.rows[0].name,"Chickpeas cooked");
 assert.equal(preset.recipe.rows[0].amount,65);assert.equal(preset.portions.beans,.813);assert.equal(preset.portions.nuts,.429);
 assert.equal(preset.nutrition.kcal,200);assert.equal(preset.nutrition.protein,6);
 assert.ok(preset.recipe.rows.every(r=>r.amountEstimated&&/Generic/.test(r.original)));
 const log=mealSnapshot(preset,[],2);assert.equal(log.portions.beans,1.626);assert.equal(log.nutrition.kcal,400);
 assert.equal(preparedComposition({name:"Unknown vegetable ready meal"}),null);
 assert.equal(preparedComposition({name:"Chocolate hummus"}),null);
 const pizza=profilePreset({...profile,name:"Margherita Pomodori"},300,"g",()=>"p");
 assert.equal(pizza.portions.refined,3);assert.equal(pizza.portions.vegetables,.863);
});
test("declared percentages outrank generic recipes, preserve residual mass and exclude nested estimates",()=>{
 const declared=declaredIngredientComposition([{text:"Chickpeas",percent:50},{text:"Tahini",percent_estimate:20},{text:"Oil",percent:10,ingredients:[{text:"Sesame seeds",percent:100}]}]);
 assert.deepEqual(declared.rows,[{name:"Chickpeas",grams:50},{name:"Oil",grams:10},{name:"Unspecified ingredients",grams:40}]);
 const profile={id:"off:1",name:"Hummus",basis:"g",source:"Open Food Facts",nutrients:{kcal:200},composition:declared.rows,compositionSource:declared.source};
 const p=profilePreset(profile,200,"g",()=>"p");
 assert.equal(p.portions.beans,1.25);assert.equal(p.portions.nuts,undefined);assert.equal(p.nutrition.kcal,400);
 assert.ok(p.recipe.rows.every(r=>r.original.includes("Open Food Facts")));
 assert.equal(declaredIngredientComposition([{text:"A",percent:60},{text:"B",percent:50}]),null);
 assert.equal(declaredIngredientComposition([{text:"A",percent_estimate:100}]),null);
 assert.equal(compositionRows({...profile,basis:"ml"},100).length,1);
 const off=openFoodProfile({code:"12345678",product_name:"Hummus",nutriments:{},ingredients:[{text:"Chickpeas",percent:50}]});
 assert.equal(off.composition[0].grams,50);assert.equal(off.composition[1].name,"Unspecified ingredients");
});
test("review exposes composition estimate before logging",()=>{
 const picker=readFileSync(new URL("./FoodSearchChoices.jsx",import.meta.url),"utf8");
 assert.match(picker,/Food composition ·/);assert.match(picker,/estimateFoodGroups\(previewRows,1\)/);
 parse(picker,{sourceType:"module",plugins:["jsx"]});
});

test("food notebook uses a single close toggle and keeps page tabs outside the scrolling content",()=>{
 const src=readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8"),tools=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("./QuickFoodDrink.css",import.meta.url),"utf8");
 parse(src,{sourceType:"module",plugins:["jsx"]});parse(tools,{sourceType:"module",plugins:["jsx"]});
 assert.match(src,/aria-label="Close food log"[^>]*onClick=\{onClose\}/);
 assert.match(src,/className="ft-cal-tabs ft-food-local-nav"/);
 assert.ok(src.indexOf('className="ft-food-fixed-header"')<src.indexOf('className="ft-food-page-scroll"'));
 assert.match(tools,/id==="food"&&panel==="food"/);assert.match(tools,/panel!=="food"&&<header>/);
 assert.match(css,/\.ft-food-bounded \.ft-food-page-scroll\{[^}]*overflow-y:auto/);
});

import {parseFoodText} from "./foodTextModel.js";
test("plain food descriptions translate counts, fractions, and explicit quantities without inventing nutrients",()=>{
 let i=0;const options={id:()=>String(++i),profiles:{}};
 const result=parseFoodText("Two slices of wholemeal toast, half an avocado and a banana",options);
 assert.deepEqual(result.rows.map(r=>[r.name.toLowerCase(),r.amount,r.unit,r.amountEstimated]),[["wholemeal bread",80,"g",true],["avocado",75,"g",true],["banana",120,"g",true]]);
 const measured=parseFoodText("200 g cooked rice and 250 ml oat milk, tomatoes 100g",options);
 assert.deepEqual(measured.rows.map(r=>[r.amount,r.unit,r.amountEstimated]),[[200,"g",false],[250,"ml",false],[100,"g",false]]);
 assert.equal(measured.rows[2].profile?.name,"Tomatoes, red, ripe, raw");
 const drink=parseFoodText("a coffee",options);assert.equal(drink.rows[0].amount,250);assert.equal(drink.rows[0].unit,"ml");
 const uncertain=parseFoodText("a bowl of curry and some rice",options);
 assert.ok(uncertain.rows.every(r=>r.amount===""));
 assert.equal(parseFoodText("mac and cheese",options).rows.length,1);
 assert.equal(parseFoodText("one and a half bananas",options).rows[0].amount,180);
 assert.equal(parseFoodText("3/4 avocado",options).rows[0].amount,112.5);
 assert.throws(()=>parseFoodText(" ",options));
 assert.throws(()=>parseFoodText("a".repeat(3001),options));
});
test("text food entry opens standard recipe review instead of immediately writing records",()=>{
 const picker=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8"),builder=readFileSync(new URL("./RecipeBuilder.jsx",import.meta.url),"utf8");
 assert.match(picker,/Describe your meal in text/);
 assert.match(picker,/initialRows=\{textReview\?\.rows\}/);
 assert.match(picker,/initialSearchOpen=\{!recipeInitial&&!textReview\}/);
 assert.match(builder,/initialRows\?\.length\?withIds\(initialRows\)/);
 for(const source of [picker,builder])parse(source,{sourceType:"module",plugins:["jsx"]});
});

import {makeCombinedBatch,combineFoodLogs,consumeBatch,batchRemaining,availableBatches,reviseBatchConsumption,discardRemainingBatch,fractionOfBatch,canCombineFood} from "./foodBatchModel.js";
import {nutritionSyncRows,decodeNutritionRows} from "../services/nutritionRecordSync.js";
test("combined batch replaces only selected meals, scales complete and partial nutrients, and preserves leftovers across days",()=>{
 const day="2026-12-17",now=new Date("2026-12-20T15:00:00Z"),base={day,time:"12:00",timestamp:Date.parse(day+"T12:00:00Z"),kind:"meal",mealCategory:"lunch"};
 const a={...base,id:"a",note:"Rice",nutrition:{kcal:400,protein:10},portions:{grains:2},recipeReference:{partial:{iron:2},estimated:{iron:1},direct:{iron:1}}};
 const b={...base,id:"b",note:"Beans",nutrition:{kcal:200,protein:15,iron:3},portions:{beans:3}};
 const other={...base,id:"other",kind:"drink"};
 const batch=makeCombinedBatch([a,b],{id:"batch",name:"Rice and beans",day,cookedWeight:600,totalServings:4});
 assert.equal(batch.recipe.nutrition.kcal,600);assert.equal(batch.recipe.nutrition.iron,undefined);assert.equal(batch.recipe.nutritionProvenance.partial.iron,5);
 assert.equal(batch.recipe.nutritionProvenance.direct.iron,4);
 assert.equal(availableBatches([batch],[a,b,other]).length,0);
 assert.equal(fractionOfBatch(150,"grams",batch),.25);assert.equal(fractionOfBatch(1,"servings",batch),.25);
 const logs=combineFoodLogs([a,b,other],[a,b],batch,{id:"meal1",day,time:"12:00",fraction:.25,mealCategory:"lunch",now});
 assert.equal(logs.length,2);assert.ok(logs.includes(other));
 const first=logs.find(r=>r.id==="meal1");
 assert.equal(first.nutrition.kcal,150);assert.equal(first.recipeReference.partial.iron,1.25);assert.equal(first.portions.beans,.75);
 assert.equal(batchRemaining(batch,logs).remaining,.75);
 const next=consumeBatch(logs,batch,{id:"meal2",day:"2026-12-18",time:"18:00",fraction:.5,mealCategory:"dinner",now});
 assert.equal(batchRemaining(batch,next).remaining,.25);
 assert.throws(()=>consumeBatch(next,batch,{id:"bad",day,time:"12:00",fraction:.5,now}));
 const revised=reviseBatchConsumption(next,batch,"meal1",.5);
 assert.equal(batchRemaining(batch,revised).remaining,0);
 assert.equal(availableBatches([batch],revised).length,0);
 assert.equal(batchRemaining(batch,revised.filter(r=>r.id!=="meal1")).remaining,.5);
 assert.equal(batchRemaining(discardRemainingBatch(batch,next),next).remaining,0);
 assert.throws(()=>combineFoodLogs([a,{...b,note:"changed"}],[a,b],batch,{id:"bad",day,time:"12:00",fraction:.25,now}));
 assert.equal(canCombineFood({...a,private:true}),false);
 assert.equal(canCombineFood(first),false);
 const storage={getItem:key=>key==="ft_food_library_v1"?JSON.stringify({...defaultLibrary(),batches:[batch]}):null};
 assert.deepEqual(decodeNutritionRows("foodLibrary",nutritionSyncRows(storage,"foodLibrary")).batches,[batch]);
});
test("batch controls use the existing daily diary and food picker",()=>{
 const daily=readFileSync(new URL("DailyFoodOverview.jsx",import.meta.url),"utf8"),picker=readFileSync(new URL("QuickFoodDrink.jsx",import.meta.url),"utf8");
 assert.ok(daily.includes("Combine foods")&&daily.includes("BatchConsumptionEditor"));
 assert.ok(picker.indexOf("<LeftoverPicker")<picker.indexOf('Saved matches":"Previous meals'));
 for(const name of ["DailyFoodOverview.jsx","QuickFoodDrink.jsx","FoodBatchPanel.jsx"])parse(readFileSync(new URL(name,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
});

test("text meal handles real dictated household measures and source-backed matches",()=>{
 let i=0;const result=parseFoodText("3 slices of seeded whole grain bread, 4 table spoons of hummus, half a packet of better nature smoke tempeh, 3 teaspoons paprika powder, 5 t spoons of vegan greed pesto",{id:()=>String(++i)});
 assert.deepEqual(result.rows.map(r=>r.amount),[120,60,110,6.9,25]);
 assert.ok(result.rows.every(r=>r.profile&&r.amountEstimated));
 assert.equal(result.rows[2].profile.name,"Better Nature Smoky Tempeh");
 assert.equal(result.rows[2].profile.nutrients.protein,20);
 assert.ok(result.rows[4].profile.name.includes("Vegan"));
 assert.equal(parseFoodText("half a packet of unknown product",{id:()=>String(++i)}).rows[0].amount,"");
 const builder=readFileSync(new URL("./RecipeBuilder.jsx",import.meta.url),"utf8");
 assert.match(builder,/initialRows\?\.length&&!autoTextLookup\.current/);
 assert.match(builder,/await searchPackagedFoods\(q\)/);
 parse(builder,{sourceType:"module",plugins:["jsx"]});
});

import {preferredProfile,setPreferredFood,supplementProfile,supplementRows} from "./personalFoodModel.js";
import {parseProductNutrition,productProfileFromText} from "./productPageNutrition.js";
import {parseUKProductPack} from "./ukProductPack.js";
test("preferred product names are unique and override generic text matches",()=>{
 const p={id:"brand-a",name:"Favourite wholemeal bread",basis:"g",nutrients:{protein:10,kcal:240},portionChoices:[{label:"slice",amount:42,unit:"g"}]};
 const q={...p,id:"brand-b",name:"Another bread"};
 let profiles=setPreferredFood({},p,"bread");
 assert.equal(preferredProfile("Bread",profiles).id,p.id);
 profiles=setPreferredFood(profiles,q,"bread");
 assert.equal(preferredProfile("bread",profiles).id,q.id);
 assert.deepEqual(profiles[p.id].preferredNames,[]);
 assert.equal(preferredProfile("bread",profiles,"ml"),null);
 const rows=parseFoodText("2 slices of bread",{profiles,id:()=>"a"}).rows;
 assert.equal(rows[0].profile.id,q.id);assert.equal(rows[0].amount,84);
});
test("supplementation only fills missing compatible minerals without changing known label values",()=>{
 const primary={id:"product",name:"Smoked tempeh",basis:"g",nutrients:{kcal:168,protein:20,fat:7.8,sodium:260,calcium:120,zinc:0}};
 const ref={id:"reference",name:"Tempeh",basis:"g",source:"UK CoFID",nutrients:{kcal:180,protein:19,fat:8,sodium:3,calcium:80,zinc:3,magnesium:70,phosphorus:200,b12:5,iron:4}};
 const fallback=supplementProfile(primary,{ref});
 assert.deepEqual(fallback.nutrients,{magnesium:70,phosphorus:200});
 const rows=supplementRows([{name:primary.name,amount:100,unit:"g",profile:primary}],{ref});
 const calc=calculateRecipe(rows,1);
 assert.equal(calc.perServing.magnesium,70);assert.equal(calc.estimated.magnesium,1);
 assert.equal(calc.perServing.calcium,120);assert.equal(calc.perServing.zinc,0);assert.equal(calc.perServing.sodium,260);assert.equal(calc.perServing.b12,undefined);
 assert.equal(supplementProfile({...primary,name:"Tempeh burger"},{ref}),null);
 assert.equal(supplementProfile(primary,{ref:{...ref,nutrients:{...ref.nutrients,fat:40}}}),null);
});
test("product page import uses explicit label units, preserves zero, and leaves unknowns blank",()=>{
 const text="Typical values per 100 g\nEnergy 700 kJ / 168 kcal\nFat 7.8 g\nOf which saturates 1.7 g\nProtein 20 g\nSalt 0.65 g\nCalcium 120 mg\nIron 2.1 mg\nPhosphorus 179 mg\nSugar 0 g";
 const data=parseProductNutrition(text);
 assert.equal(data.basis,"g");assert.equal(data.nutrients.kcal,168);assert.equal(data.nutrients.sodium,260);assert.equal(data.nutrients.sugar,0);assert.equal(data.nutrients.phosphorus,179);assert.equal(data.nutrients.b12,undefined);
 const p=productProfileFromText({name:"Smoky tempeh",url:"https://example.com/product",text,id:"example"});assert.equal(p.id,"web:example");
 assert.throws(()=>parseProductNutrition("Protein 20 g\nFat 7.8 g\nSalt 1 g"));
});
test("UK product packs preserve source identity, unknown basis and missing nutrients",()=>{
 const pack={schema:1,source:"Open Food Facts",license:"ODbL-1.0",country:"en:united-kingdom",products:[{code:"12345678",product_name:"Example",nutriments:{proteins_100g:12,fat_100g:0}}]};
 const p=parseUKProductPack(pack)["off:12345678"];
 assert.equal(p.basis,null);assert.equal(p.nutrients.protein,12);assert.equal(p.nutrients.fat,0);assert.equal(p.nutrients.iron,undefined);
 assert.throws(()=>parseUKProductPack({...pack,license:"unknown"}));
 for(const path of ["UsualFoods.jsx","FoodLibraryPanel.jsx","RecipeBuilder.jsx","FoodSearchChoices.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
});

import {normalizeLabelPhotoText,photoLabelProfile} from "./productPageNutrition.js";
test("nutrition label photo recognises adjacent split rows and keeps unknown values blank",()=>{
 const text="Nutrition information\nPer 100 g\nEnergy\n700 kJ / 168 kcal\nFat\n7.8 g\nProtein 20 g\nSalt\n0.65 g\nCalcium 120 mg";
 const normalized=normalizeLabelPhotoText(text);
 assert.ok(normalized.includes("Protein 20 g")&&normalized.includes("Fat 7.8 g"));
 const p=photoLabelProfile({name:"Smoky tempeh",text,id:"photo-test"});
 assert.equal(p.id,"photo:photo-test");assert.equal(p.source,"Package label (photo)");
 assert.equal(p.basis,"g");assert.equal(p.nutrients.kcal,168);assert.equal(p.nutrients.protein,20);assert.equal(p.nutrients.sodium,260);assert.equal(p.nutrients.calcium,120);assert.equal(p.nutrients.iron,undefined);
 assert.throws(()=>photoLabelProfile({name:"Food",text:"Per serving\nPer 100 g\nProtein 20 g\nFat 7 g\nSalt 1 g",id:"x"}),/Serving column/);
 assert.throws(()=>photoLabelProfile({name:"Food",text:"Protein 20 g\nFat 7 g\nSalt 1 g",id:"x"}),/per 100/);
 const liquid=photoLabelProfile({name:"Drink",text:"Per 100 ml\nProtein 1 g\nFat 0 g\nCarbohydrates 4 g",id:"liquid"});
 assert.equal(liquid.basis,"ml");assert.equal(liquid.nutrients.fat,0);
});
test("photo import requires explicit review and reuses local recognition without uploading images",()=>{
 const src=readFileSync(new URL("./UsualFoods.jsx",import.meta.url),"utf8"),scanner=readFileSync(new URL("./nutritionLabelScanner.js",import.meta.url),"utf8");
 assert.match(src,/capture="environment"/);assert.match(src,/Choose photo/);assert.match(src,/Extract nutrients/);assert.match(src,/isPhoto&&!reviewed/);
 assert.match(scanner,/registerPlugin\("BloodDocumentScan"\)/);assert.match(scanner,/scanner.scan\(\{base64,kind:"image"\}\)/);
 assert.doesNotMatch(scanner,/fetch\(|https:\/\//);
 parse(src,{sourceType:"module",plugins:["jsx"]});
});

import {declaredCompositionFromText} from "./preparedFoodComposition.js";
test("offline UK pack uses declared top-level ingredient shares and keeps the rest unknown",()=>{
 const composition=declaredCompositionFromText("Ingredients: Chickpeas (60%), water, tahini (12%), seasoning (salt, paprika 5%)");
 assert.deepEqual(composition.rows,[{name:"Chickpeas",grams:60},{name:"tahini",grams:12},{name:"Unspecified ingredients",grams:28}]);
 assert.equal(declaredCompositionFromText("Beans, water, oil"),null);
 const profile=openFoodProfile({code:"0123456789012",product_name:"Example hummus",nutriments:{proteins_100g:8},ingredients_text:"Chickpeas (60%), water, tahini (12%)"});
 assert.equal(profile.composition[0].grams,60);assert.equal(profile.basis,null);
});
test("supplementation distinguishes dry from cooked ingredients",()=>{
 const a={id:"a",name:"Cooked chickpeas",basis:"g",nutrients:{protein:8,kcal:150,fat:3}};
 const b={id:"b",name:"Chickpeas, boiled",source:"UK CoFID",basis:"g",nutrients:{protein:8,kcal:145,fat:3,magnesium:40}};
 assert.equal(supplementProfile(a,{b}).nutrients.magnesium,40);
 assert.equal(supplementProfile(a,{b:{...b,name:"Chickpeas, dry"}}),null);
});

test("main meal component confirmations return to the picker without closing dinner",()=>{
 const source=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8");
 parse(source,{sourceType:"module",plugins:["jsx"]});
 assert.match(source,/const continueMeal=\["breakfast","lunch","dinner"\]\.includes\(mealCategory\)/);
 const reset=source.slice(source.indexOf(" const afterMealComponent="),source.indexOf(" const saveFood="));
 assert.match(reset,/if\(!continueMeal\)\{onClose\?\.\(\);return\}/);
 assert.match(reset,/setSearch\(""\)/);assert.match(reset,/setMode\("food"\)/);
 const recipe=source.slice(source.indexOf(" const logRecipe="),source.indexOf(" const confirmPreset="));
 assert.match(recipe,/afterMealComponent\(\)/);assert.doesNotMatch(recipe,/onClose\?\.\(\)/);
 assert.match(source,/added to \{mealCategory\}/);
});
