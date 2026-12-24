import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {learnConfirmedTextRows,learnedFood,learnedPortion,namedSavedMeal,recentMealLogs,rankSavedMeals} from "./foodLearningModel.js";
import {parseFoodText} from "./foodTextModel.js";
import {makeRecipePreset} from "./recipeNutrition.js";
import {defaultLibrary,FOOD_LIBRARY_KEY} from "./foodLibrary.js";
import {nutritionSyncRows,decodeNutritionRows} from "../services/nutritionRecordSync.js";
const p={id:"test-bread",name:"Favourite seeded bread",basis:"g",nutrients:{kcal:240,protein:10}};
const row={name:"bread",textName:"bread",textQuantity:2,textMeasure:"slice",textSize:"",textPortionEligible:true,profile:p,matchQuality:"direct",unit:"g",amount:86,amountEstimated:false,textMatchConfirmed:true,textPortionConfirmed:true};
test("learn a confirmed product and household weight, then scale the next text entry",()=>{
 const library=learnConfirmedTextRows(defaultLibrary(),[row],1);
 assert.equal(learnedFood("bread",library.foodLearning,library.nutritionProfiles).profile.id,p.id);
 assert.equal(learnedPortion("bread",p,"slice","",library.foodLearning),43);
 const rows=parseFoodText("3 slices of bread",{profiles:library.nutritionProfiles,lessons:library.foodLearning,id:()=>"row"}).rows;
 assert.equal(rows[0].amount,129);assert.equal(rows[0].profile.id,p.id);assert.equal(rows[0].learnedPortion,true);assert.equal(rows[0].learnedMatch,true);assert.equal(rows[0].amountEstimated,true);
 assert.equal(parseFoodText("100 g bread",{profiles:library.nutritionProfiles,lessons:library.foodLearning,id:()=>"row"}).rows[0].amount,100);
 assert.equal(learnedPortion("bread",p,"slice","large",library.foodLearning),null);
 const other={...p,id:"preferred",preferredNames:["bread"]};
 assert.equal(parseFoodText("2 slices of bread",{profiles:{...library.nutritionProfiles,preferred:other},lessons:library.foodLearning,id:()=>"row"}).rows[0].profile.id,other.id);
});
test("unconfirmed estimates do not become personal portion facts; lessons survive sync",()=>{
 const original=defaultLibrary();assert.equal(learnConfirmedTextRows(original,[{...row,textMatchConfirmed:false,amountEstimated:true}]),original);
 assert.equal(learnConfirmedTextRows(original,[{...row,textMatchConfirmed:false,textPortionEligible:false}]),original);
 const preset=makeRecipePreset({id:"recipe",name:"Toast",icon:"toast",rows:[row],servings:1});
 const lib=learnConfirmedTextRows(original,preset.recipe.rows,2);
 const storage={getItem:k=>k===FOOD_LIBRARY_KEY?JSON.stringify(lib):null};
 const restored=decodeNutritionRows("foodLibrary",nutritionSyncRows(storage,"foodLibrary"));
 assert.equal(learnedPortion("bread",p,"slice","",restored.foodLearning),43);
});
test("saved meal names must match uniquely and private or future logs are not suggested",()=>{
 const a={id:"a",name:"Porridge"},b={id:"b",name:"Toast"};
 assert.equal(namedSavedMeal("I had my usual porridge",[a,b]),a);
 assert.equal(namedSavedMeal("porridge and berries",[a,b]),null);
 assert.equal(namedSavedMeal("porridge",[a,{...a,id:"c"}]),null);
 const meal={id:"m",kind:"meal",mealCategory:"breakfast",note:"Beans",day:"2026-12-22",timestamp:1,nutrition:{kcal:200}};
 assert.deepEqual(recentMealLogs([meal,{...meal,id:"private",note:"Secret",isPrivate:true},{...meal,id:"future",note:"Later",day:"2026-12-25"},{...meal,id:"batch",note:"Leftover",batchId:"b"}],[],{day:"2026-12-24",category:"breakfast"}),[meal]);
 assert.equal(rankSavedMeals([a,b],[{...meal,presetId:"b"}],{category:"breakfast"})[0].id,"b");
 assert.equal(rankSavedMeals([{...a,favourite:true},b],[{...meal,presetId:"b"}],{category:"breakfast"})[0].id,"a");
});
test("food editor and library expose remembered corrections and recent meals",()=>{
 for(const name of ["QuickFoodDrink.jsx","RecipeBuilder.jsx","UsualFoods.jsx"]){
 const text=readFileSync(new URL("./"+name,import.meta.url),"utf8");parse(text,{sourceType:"module",plugins:["jsx"]});
 }
 const picker=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8");assert.match(picker,/Remember confirmed food and portion corrections/);assert.match(picker,/Recently eaten/);assert.match(picker,/learnConfirmedTextRows/);
});
