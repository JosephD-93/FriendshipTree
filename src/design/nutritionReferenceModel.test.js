import test from "node:test";
import assert from "node:assert/strict";
import {resolveNutritionProfile,nutrientReferences,rangeStatus,rangeGeometry,averageNutrientDays,previousDays} from "./nutritionReferenceModel.js";
import {RECIPE_FIELDS} from "./recipeNutrition.js";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
test("adult profile uses recorded weight on or before the diary date",()=>{
 const p=resolveNutritionProfile({}, {ageGroup:"24-34",sex:"men",height:178},[{localTime:"2026-12-20T09:00",values:{weight:72}},{localTime:"2026-12-22T09:00",values:{weight:73}}],"2026-12-21");
 assert.equal(p.mass,72);const refs=nutrientReferences(p);assert.equal(refs.protein.low,72*.83);assert.equal(refs.vitaminK.low,72);assert.equal(refs.iron.low,8.7);
 assert.equal(refs.kcal,undefined);assert.equal(refs.sugar,undefined);assert.equal(refs.vitaminA,undefined);
 const train=nutrientReferences({...p,training:"training"});assert.equal(train.protein.low,72*1.4);assert.equal(train.protein.high,144);assert.equal(train.protein.limit,undefined);
});
test("unknown or incompatible profile does not fabricate recommendations",()=>{
 assert.deepEqual(nutrientReferences(resolveNutritionProfile()),{});
 assert.deepEqual(nutrientReferences(resolveNutritionProfile({age:30,exclude:true})),{});
 assert.equal(nutrientReferences(resolveNutritionProfile({}, {sex:"women",ageGroup:"40-54"})).iron,undefined);
 assert.equal(nutrientReferences(resolveNutritionProfile({sex:"women",age:32})).iron.low,14.8);
 const p=resolveNutritionProfile({sex:"men",age:32,height:178,mass:72,pal:1.6});
 assert.ok(Math.abs(nutrientReferences(p).kcal.point-(720+1112.5-160+5)*1.6)<1e-8);
});
test("only true upper limits flag excess; incomplete intake and unknowns do not signal deficiency",()=>{
 const refs=nutrientReferences(resolveNutritionProfile({age:32,mass:72,training:"training"}),{vitaminD:20});
 assert.equal(refs.vitaminD.limit,100);assert.equal(rangeStatus({value:120},refs.vitaminD),"above");
 assert.equal(rangeStatus({value:120,estimated:true},refs.vitaminD),"possible-above");
 assert.equal(rangeStatus({value:3,partial:true},refs.vitaminD),"partial");
 assert.equal(rangeStatus({value:160},refs.protein),"neutral");
 assert.equal(rangeStatus({value:null},refs.protein),"unknown");assert.equal(rangeGeometry({value:null},refs.protein).marker,null);
 assert.ok(rangeGeometry({value:300},refs.protein).marker<=100);
});
test("weekly nutrient averages report recorded-day coverage and genuine zero",()=>{
 const fields=[["protein","Protein","g"]],days=[{protein:{value:60}},{protein:{value:null}},{protein:{value:0}}];
 const avg=averageNutrientDays(days,fields).protein;
 assert.equal(avg.value,30);assert.equal(avg.daysKnown,2);assert.equal(avg.partial,true);
 assert.equal(averageNutrientDays([{protein:{value:null}}],fields).protein.value,null);
 assert.deepEqual(previousDays("2026-12-22").slice(-2),["2026-12-21","2026-12-22"]);
});
test("range interface JSX parses and applies only to daily dashboard",()=>{
 for(const file of ["NutrientRange.jsx","NutritionBreakdown.jsx","NutritionDashboard.jsx","DailyFoodOverview.jsx"])parse(readFileSync(new URL("./"+file,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
 assert.match(readFileSync(new URL("./NutritionDashboard.jsx",import.meta.url),"utf8"),/references=\{references\}/);
});

import {nutrientContribution} from "./nutritionReferenceModel.js";
import {nutritionPreferences} from "./nutritionDisplay.js";
import {usdaServingChoices,packageServingChoices,savePersonalServing,readPersonalServings} from "./foodServingModel.js";
test("selectable standards use chosen weight and energy and keep upper limits",()=>{
 const p=resolveNutritionProfile({age:30,mass:70});
 const r=nutrientReferences(p,{kcal:2000},{protein:{mode:"uk"},carbs:{mode:"efsa"},fat:{mode:"efsa"},vitaminD:{mode:"custom",unit:"g/day",value:20}});
 assert.equal(r.protein.low,52.5);assert.equal(r.carbs.low,225);assert.equal(r.carbs.high,300);assert.ok(Math.abs(r.fat.high-700/9)<1e-8);
 assert.equal(r.vitaminD.point,20);assert.equal(r.vitaminD.limit,100);
 const c=nutrientReferences(p,{kcal:2000},{protein:{mode:"custom",unit:"g/kg",value:1.2}});
 assert.equal(c.protein.point,84);assert.equal(nutrientReferences(p,{}, {carbs:{mode:"efsa"}}).carbs,undefined);
});
test("density compares energy shares but does not reward excess or incomplete data",()=>{
 const n={value:20},energy={value:200},ref={low:70},goal={point:2000};
 assert.ok(Math.abs(nutrientContribution(n,energy,ref,goal).value-20/7)<1e-8);
 assert.equal(nutrientContribution(n,{value:0},ref,goal),null);
 assert.equal(nutrientContribution({...n,partial:true},energy,ref,goal),null);
 assert.equal(nutrientContribution(n,energy,{limit:2400},goal),null);
 assert.equal(nutrientContribution(n,energy,null,null,"per100kcal").value,10);
});
test("metric preferences normalize and preserve user-selected arrangements",()=>{
 const p=nutritionPreferences({pins:["protein","fiber"],metricLayout:{shape:"rectangle",count:6,columns:3,arrangement:"mixed",display:"progress"},standards:{protein:{mode:"custom",unit:"g/kg",value:1.2}},densityMode:"density"});
 assert.equal(p.metricLayout.shape,"rectangle");assert.equal(p.metricLayout.count,6);assert.equal(p.standards.protein.value,1.2);assert.equal(p.densityMode,"density");
 assert.equal(nutritionPreferences({metricLayout:{shape:"invalid"}}).metricLayout.shape,"circle");
});
test("household quantities retain their stated weight; package measures require explicit unit",()=>{
 assert.deepEqual(usdaServingChoices({foodPortions:[{amount:3,measureUnit:{name:"tablespoon"},gramWeight:33.9}]}),[{grams:33.9,unit:"g",label:"3 tablespoon"}]);
 assert.deepEqual(packageServingChoices({serving_quantity:30,serving_quantity_unit:"g",serving_size:"2 tbsp",product_quantity:400,product_quantity_unit:"g"}),[{amount:30,unit:"g",label:"2 tbsp"},{amount:400,unit:"g",label:"Whole package"}]);
 const m=new Map(),s={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 savePersonalServing("a","g","3 tbsp",30,s);assert.equal(readPersonalServings("a","g",s)[0].amount,30);assert.equal(readPersonalServings("a","ml",s).length,0);
 assert.throws(()=>savePersonalServing("a","g","piece",0,s));
});
test("redesigned food navigation, serving and health components parse",()=>{
 for(const file of ["FoodSearchChoices.jsx","DailyFoodOverview.jsx","NutritionDashboard.jsx","NutritionBreakdown.jsx","NutrientRange.jsx","FoodLibraryPanel.jsx","MealComposer.jsx","StackHealthOverview.jsx","QuickFoodDrink.jsx"])parse(readFileSync(new URL("./"+file,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
 assert.match(readFileSync(new URL("./DailyFoodOverview.jsx",import.meta.url),"utf8"),/aria-label="Food pages"/);
});
