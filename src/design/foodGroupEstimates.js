import {preparedComposition} from "./preparedFoodComposition.js";
// These are rough app tracker portions, not a formal Daily Dozen conversion.
// Fruit/veg use 80 g; potatoes/fries are not a fruit/veg portion.
// Other denominators are transparent working assumptions, editable as totals.
export const GROUP_PORTION_GRAMS={fruit:80,berries:80,greens:80,cruciferous:80,vegetables:80,beans:80,grains:50,refined:50,nuts:28,flax:7,spices:2};
const normal=s=>String(s||"").toLowerCase().normalize("NFKC").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
// Match clearly identified ingredients, not composite dish names. For example,
// a plant burger is not 100% pulses, and fruit jam is not a fruit portion.
export function classifyFoodGroup(name){
 const n=normal(name);
 if(/^(?:white bread pizza base|white wheat pizza base)$/.test(n))return {group:"refined",grams:50};
 if(/^(?:tahini|sesame seeds|sesame seed paste)$/.test(n))return {group:"nuts",grams:28};
 if(!n||/\b(juice|smoothie|jam|jelly|sauce|ketchup|catsup|mayonnaise|mayo|burger|patty|pizza|sandwich|salad dressing|cake|biscuit|cookie|pie|fries|chips|crisps|potato|potatoes|cheese|milk|yogurt|yoghurt|sweetened|chocolate|oil|syrup|flour|protein isolate|powder|dried|dry|uncooked|mixed dish)\b/.test(n)){
  if(/^(sesame burger bun|hamburger bun(?: sesame)?|burger bun|rolls hamburger or hotdog plain)$/.test(n))return {group:"refined",grams:50};
  return null;
 }
 if(/^(strawberries|strawberry|blueberries|blueberry|raspberries|raspberry|blackberries|blackberry|cranberries|cranberry|mixed berries|currants)\b/.test(n))return {group:"berries",grams:80};
 if(/^(apples?|bananas?|pears?|oranges?|mandarins?|clementines?|grapes?|mango(?:es)?|pineapple|kiwi(?:fruit)?|peaches?|nectarines?|plums?|apricots?|melons?|watermelon|cherries|pomegranates?|avocados?)\b/.test(n))return {group:"fruit",grams:80};
 if(/^(broccoli|cauliflower|cabbage|brussels sprouts|kale|bok choy|pak choi|radishes?|watercress)\b/.test(n))return {group:"cruciferous",grams:80};
 if(/^(lettuce|spinach|rocket|arugula|chard|collards|leafy greens)\b/.test(n))return {group:"greens",grams:80};
 if(/^(tomatoes|tomato|onions?|carrots?|peppers?|bell peppers?|cucumbers?|courgettes?|zucchini|aubergines?|eggplant|mushrooms?|celery|asparagus|beetroot|beets|leeks|green beans|squash|pumpkin|peas green)\b/.test(n))return {group:"vegetables",grams:80};
 if(/^(chickpeas?|garbanzo beans|lentils?|black beans|kidney beans|pinto beans|navy beans|white beans|butter beans|edamame|soybeans|split peas|beans (?:black|kidney|white|pinto|navy))\b/.test(n))return {group:"beans",grams:80};
 if(/^(?:seeded )?(whole grain bread|wholemeal bread|whole wheat bread|wholegrain bread|bread whole wheat|bread wholemeal|brown rice|rice brown|cooked oats|oatmeal cooked|quinoa cooked|cooked quinoa|whole wheat pasta|wholemeal pasta)\b/.test(n))return {group:"grains",grams:/bread/.test(n)?40:100};
 if(/^(white bread|bread white|plain roll|white rice|rice white|pasta cooked|cooked pasta|bread rolls?)\b/.test(n))return {group:"refined",grams:/bread|roll/.test(n)?40:100};
 if(/^(almonds?|walnuts?|cashews?|pistachios?|hazelnuts?|peanuts?|pumpkin seeds?|sunflower seeds?|chia seeds?|nuts almonds|nuts walnuts)\b/.test(n))return {group:"nuts",grams:28};
 if(/^(flaxseeds?|flax seeds?|linseeds?)\b/.test(n))return {group:"flax",grams:7};
 if(/^(cinnamon|turmeric|cumin|paprika|oregano|basil|black pepper|spices)\b/.test(n))return {group:"spices",grams:2};
 return null;
}
export function estimateFoodGroups(rows,servings=1){
 const portions={},weights={},unclassified=[],missingWeights=[],contributors={};const count=Number(servings);
 if(!Number.isFinite(count)||count<=0)return {portions,weights,unclassified,missingWeights,contributors};
 for(const row of rows||[]){
  const amount=Number(row.amount);if(!(amount>0)||!Number.isFinite(amount)||row.unit!=="g"){unclassified.push(row.name);if(!(amount>0)||!Number.isFinite(amount))missingWeights.push(row.name);continue}
  const group=classifyFoodGroup(row.name)||(!row.name?.trim()?classifyFoodGroup(row.profile?.name):null);
  if(!group){unclassified.push(row.name);continue}
  const g=amount/count;(contributors[group.group]??=[]).push({name:row.name,grams:g,portions:g/group.grams,estimated:!!row.amountEstimated});weights[group.group]=(weights[group.group]||0)+g;portions[group.group]=(portions[group.group]||0)+g/group.grams;
 }
 return {portions:Object.fromEntries(Object.entries(portions).map(([id,value])=>[id,Math.round(value*1000)/1000])),weights,unclassified:unclassified.filter(Boolean),missingWeights:missingWeights.filter(Boolean),contributors};
}
// FNDDS ingredient weights describe inputs, not necessarily finished cooked
// weights. Scale their relative composition to the chosen serving and label it
// as an approximation. Reject incomplete ingredient lists rather than inflate
// the known components.
export function surveyComposition(inputFoods){
 if(!Array.isArray(inputFoods)||!inputFoods.length||inputFoods.length>100)return [];
 const rows=inputFoods.map(r=>({name:String(r.ingredientDescription||r.foodDescription||"").trim(),grams:Number(r.ingredientWeight)}));
 return rows.every(r=>r.name&&Number.isFinite(r.grams)&&r.grams>0)?rows:[];
}
export function compositionRows(profile,grams,id=()=>crypto.randomUUID()){
 const amount=Number(grams);if(!Number.isFinite(amount)||amount<=0||amount>10000)throw Error("Confirm the serving size");
 const supplied=Array.isArray(profile.composition)&&profile.composition.length<=100&&profile.composition.length>0&&profile.composition.every(r=>typeof r.name==="string"&&r.name.trim()&&typeof r.grams==="number"&&Number.isFinite(r.grams)&&r.grams>0);
 const model=profile.basis==="g"?(supplied?{rows:profile.composition,source:profile.compositionSource||"FNDDS ingredient weight ratio; adjusted to chosen serving"}:preparedComposition(profile)):null;
 const components=model?.rows||[],total=components.reduce((n,r)=>n+r.grams,0);
 if(total>0)return components.map(r=>({id:id(),name:r.name,amount:Math.round(amount*r.grams/total*1000)/1000,unit:"g",profile:null,amountEstimated:true,matchQuality:"equivalent",original:model.source})).filter(r=>r.amount>0);
 return [{id:id(),name:profile.name,amount,unit:profile.basis,profile,amountEstimated:false,matchQuality:"equivalent",original:"Selected food profile; no separate ingredient breakdown supplied"}];
}
