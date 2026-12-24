import test from "node:test";
import assert from "node:assert/strict";
import {parseFoodText} from "./foodTextModel.js";
import {estimateFoodGroups} from "./foodGroupEstimates.js";
import {rankIngredientCandidates} from "./compositeNutrition.js";
test("breakfast household quantities, synonyms and basic raw-food matches",()=>{
 const rows=parseFoodText("500 ml unsweetened soya milk, large banana, large handful blueberries, 3 t spoons sugar",{id:()=>String(Math.random())}).rows;
 assert.deepEqual(rows.map(r=>[r.name,r.amount,r.unit]),[["unsweetened soy milk",500,"ml"],["banana",136,"g"],["blueberries",100,"g"],["sugar",12,"g"]]);
 assert.equal(rows[0].profile.basis,"ml");assert.equal(rows[1].profile.name,"Bananas, raw");assert.equal(rows[2].profile.name,"Blueberries, raw");
 assert.equal(rows[0].amountEstimated,false);assert.ok(rows.slice(1).every(r=>r.amountEstimated));
 assert.equal(rows[2].textSize,"large");assert.equal(rows[2].textMeasure,"handful");assert.equal(rows[3].textQuantity,3);
 const groups=estimateFoodGroups(rows,1);assert.equal(groups.portions.fruit,1.7);assert.equal(groups.portions.berries,1.25);assert.equal(groups.contributors.fruit[0].grams,136);assert.equal(groups.missingWeights.length,0);
});
test("missing portions are reported and not counted; banana desserts are not raw fruit matches",()=>{
 const groups=estimateFoodGroups([{name:"banana",amount:160,unit:"g",amountEstimated:true},{name:"blueberries",amount:"",unit:"g"},{name:"soy milk",amount:500,unit:"ml"}]);assert.equal(groups.portions.fruit,2);assert.equal(groups.portions.berries,undefined);assert.deepEqual(groups.missingWeights,["blueberries"]);
 const mk=name=>({name,basis:"g",nutrients:{kcal:1}});assert.deepEqual(rankIngredientCandidates("banana",["Banana bread, homemade","Banana split","Melon, banana (Navajo)","Bananas, raw"].map(mk)).map(x=>x.name),["Bananas, raw"]);
});
