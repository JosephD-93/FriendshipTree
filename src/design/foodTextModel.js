// Local, deterministic food-text parser. Household weights are estimates, not
// measured servings or nutrient data. Unsupported wording remains editable.
import {parseIngredientLine,savedIngredientPortions} from "./recipeNutrition.js";
import {LOCAL_NUTRITION_PROFILES} from "./nutritionSeed.js";
import {preferredProfile,supplementRows} from "./personalFoodModel.js";
import {servingChoices} from "./foodSearchModel.js";
import {learnedFood,learnedPortion} from "./foodLearningModel.js";
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,half:.5,quarter:.25,a:1,an:1};
const quantity=s=>{if(Object.hasOwn(words,s))return words[s];if(/^\d+\/\d+$/.test(s)){const [a,b]=s.split("/").map(Number);return b?a/b:NaN}return Number(s)};
const numberPattern="(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?|[¼½¾⅓⅔⅛]|one|two|three|four|five|six|seven|eight|nine|ten|half|quarter|an|a)";
const countPattern=new RegExp("^("+numberPattern+")\\s+(.+)$","i");
const fractions={"¼":.25,"½":.5,"¾":.75,"⅓":1/3,"⅔":2/3,"⅛":.125};
function countValue(s){const t=s.toLowerCase();if(Object.hasOwn(fractions,t))return fractions[t];if(/^\d+\s+\d+\/\d+$/.test(t)){const [a,b]=t.split(/\s+/);return Number(a)+quantity(b)}return quantity(t)}
// Working portion estimates for familiar foods only. No assumed density.
const defaults=[
 [/^(?:white |granulated |caster )?sugar$/,"teaspoon",4,"g"],[/^(?:white |granulated |caster )?sugar$/,"tablespoon",12,"g"],
 [/^(?:rolled |porridge )?oats$/,"tablespoon",5,"g"],
 [/^(?:unsweetened )?(?:soy|soya) (?:milk|drink)$/,"cup",250,"ml"],
 [/^(?:seeded )?(?:(?:wholemeal|wholegrain|whole grain|whole wheat|white|sourdough) )?(?:bread|toast)$/,"slice",40,"g"],
 [/^(?:hummus|houmous)$/,"tablespoon",15,"g"],[/^(?:hummus|houmous)$/,"teaspoon",5,"g"],
 [/^(?:ground )?paprika(?: powder)?$/,"teaspoon",2.3,"g"],[/^(?:ground )?paprika(?: powder)?$/,"tablespoon",6.9,"g"],
 [/^(?:vegan )?(?:green |basil )?pesto$/,"teaspoon",5,"g"],[/^(?:vegan )?(?:green |basil )?pesto$/,"tablespoon",15,"g"],
 [/^avocados?$/,"item",150,"g"],[/^bananas?$/,"item",120,"g"],
 [/^apples?$/,"item",150,"g"],[/^pears?$/,"item",160,"g"],
 [/^oranges?$/,"item",130,"g"],[/^kiwis?(?:fruit)?$/,"item",75,"g"],
 [/^clementines?$/,"item",75,"g"],[/^carrots?$/,"item",70,"g"],
 [/^tomato(?:es)?$/,"item",100,"g"],[/^onions?$/,"item",110,"g"],
 [/^(?:blueberries|raspberries|strawberries|blackberries|mixed berries|grapes)$/,"handful",80,"g"],
 [/^(?:almonds|walnuts|cashews|peanuts|mixed nuts)$/,"handful",28,"g"],
 [/^(?:water|black coffee|coffee|black tea|tea|herbal tea)$/,"cup",250,"ml"]
];
const cleanName=s=>s.trim().replace(/^(?:of\s+|an?\s+|the\s+)/i,"").trim();
const normalizeFood=s=>s.replace(/\bsoya\b/gi,"soy").replace(/\bvegan greed pesto\b/i,"vegan green pesto").replace(/\bbetter nature smoke(?:d)? tempeh\b/i,"Better Nature Smoky Tempeh").replace(/^(wholemeal|wholegrain|whole grain|whole wheat|white) toast$/i,(_,x)=>x+" bread").replace(/^whole grain bread$/i,"wholegrain bread");
const pluralName=s=>norm(s).replace(/\b(avocados|bananas|apples|pears|oranges|clementines|carrots|onions|kiwis)\b/g,x=>x.slice(0,-1)).replace(/\btomatoes\b/g,"tomato");
export const profileKey=s=>{const k=pluralName(s).replace(/\bsoya\b/g,"soy");if(/^(?:banana|bananas)(?: raw| flesh only| fresh| peeled)?$/.test(k))return "banana";if(/^(?:blueberry|blueberries)(?: raw| fresh)?$/.test(k))return "blueberries";if(/^(?:sugar white|white sugar|sugar granulated|granulated sugar|sugar white granulated)$/.test(k))return "sugar";if(/^(?:unsweetened soy (?:milk|drink)|soy (?:milk|drink) unsweetened)$/.test(k))return "unsweetened soy milk";return k};
export function exactProfile(name,profiles,basis){const preferred=preferredProfile(name,profiles,basis);if(preferred)return preferred;const k=profileKey(name);const candidates=[...new Map([...LOCAL_NUTRITION_PROFILES,...Object.values(profiles||{})].filter(p=>p?.id&&p.nutrients&&[ "g","ml"].includes(p.basis)&&(!basis||basis===p.basis)).map(p=>[p.id,p])).values()].filter(p=>[p.name,...(p.aliases||[])].some(n=>profileKey(n)===k));const stored=candidates.filter(p=>Object.hasOwn(profiles||{},p.id));if(stored.length===1)return stored[0];if(candidates.length===1)return candidates[0];const common=["banana","blueberries","sugar"].includes(k);if(common&&candidates.length){return [...candidates].sort((a,b)=>Number(b.source==="UK CoFID")-Number(a.source==="UK CoFID")||Object.keys(b.nutrients).length-Object.keys(a.nutrients).length||String(a.id).localeCompare(String(b.id)))[0]}return null}
function measured(original,name,amount,unit,profile=null,estimated=false){return {original,name,amount:Number.isFinite(amount)&&amount>0&&amount<=10000?Number(amount.toFixed(3)):"",unit,profile,matchQuality:"equivalent",amountEstimated:estimated}}
function splitFoodText(text){
 let s=String(text||"").trim().replace(/^\s*(?:for (?:breakfast|lunch|dinner|a snack)\s*[:,]?\s*)?(?:i (?:had|ate|drank)|i've (?:had|eaten))\s+/i,"");
 // Keep common named dishes together; never decompose a mixed meal by guessing.
 const protectedDishes=[];
 s=s.replace(/\b(?:mac(?:aroni)? and cheese|fish and chips|bread and butter|rice and peas|sweet and sour|salt and pepper|beans on toast)\b/gi,m=>{protectedDishes.push(m);return "FTDISH"+(protectedDishes.length-1)+"TOKEN"});
 s=s.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+) and a half\b/gi,(_,n)=>String((words[n.toLowerCase()]||Number(n))+.5));
 return s.split(/\r?\n|[,;+]|\s+(?:and|with|plus)\s+/i).map(v=>v.replace(/FTDISH(\d+)TOKEN/g,(_,i)=>protectedDishes[Number(i)]).replace(/^\s*[-•]\s*/,"").trim()).filter(Boolean);
}
export function parseFoodText(text,{profiles={},presets=[],lessons=[],id=()=>crypto.randomUUID()}={}){
 if(typeof text!=="string"||!text.trim())throw Error("Describe what you ate");
 if(text.length>3000)throw Error("Keep the meal description under 3,000 characters");
 const parts=splitFoodText(text);if(!parts.length||parts.length>30)throw Error("Enter up to 30 foods per meal");
 const match=(name,basis)=>{const preferred=preferredProfile(name,profiles,basis);if(preferred)return {profile:preferred,quality:"direct"};const learned=learnedFood(name,lessons,profiles,basis);return learned?{...learned,learned:true}:{profile:exactProfile(name,profiles,basis),quality:"equivalent"}};
 const rows=parts.map(original=>{
  // First use the existing explicit mass/volume parser (including fractions).
  let explicit=parseIngredientLine(original);
  if(!explicit.amount){const tail=original.match(/^(.+?)\s+\(?([\d.]+\s*(?:kg|g|ml|l|grams?|millilitres?|litres?|oz|lbs?))\)?$/i);if(tail)explicit=parseIngredientLine(tail[2]+" "+tail[1])}
  if(!explicit.amount){const leading=original.match(new RegExp("^("+numberPattern+")\\s+(.*)$","i"));if(leading){const n=countValue(leading[1]);if(Number.isFinite(n))explicit=parseIngredientLine(n+" "+leading[2])}}
  if(explicit.amount){const name=normalizeFood(cleanName(explicit.name)),m=match(name,explicit.unit);return {...measured(original,name,Number(explicit.amount),explicit.unit,m.profile),matchQuality:m.quality,textName:name,learnedMatch:!!m.learned,id:id()}}
  let count=1,description=original,hasCount=false;
  const m=original.match(countPattern);if(m){count=countValue(m[1]);description=cleanName(m[2]);hasCount=true}
  description=description.replace(/\btable\s+spoons?\b/gi,"tablespoons").replace(/\btea\s+spoons?\b/gi,"teaspoons").replace(/\bt\s+spoons?\b/gi,"teaspoons");
  let size="";const leadingSize=description.match(/^(small|medium|large|level|heaped)\s+(.+)$/i);if(leadingSize){size=leadingSize[1].toLowerCase();description=leadingSize[2];}
  const measure=description.match(/^(slices?|pieces?|cups?|mugs?|glasses?|handfuls?|tablespoons?|tbsp|teaspoons?|tsp|bowls?|portions?|servings?|scoops?|packs?|packets?|cans?|tins?)\s+(?:of\s+)?(.+)$/i);
  let household=measure?measure[1].toLowerCase():"item";
  household=({tbsp:"tablespoon",tsp:"teaspoon",mugs:"cup",mug:"cup",glasses:"glass",pieces:"piece",slices:"slice",cups:"cup",handfuls:"handful",tablespoons:"tablespoon",teaspoons:"teaspoon",bowls:"bowl",servings:"serving",portions:"portion",scoops:"scoop",packs:"pack",packets:"packet",cans:"can",tins:"tin"})[household]||household;
  let name=normalizeFood(cleanName(measure?measure[2]:description));
  const sizeMatch=name.match(/^(small|medium|large)\s+(.+)$/i);if(sizeMatch){size=sizeMatch[1].toLowerCase();name=normalizeFood(sizeMatch[2])}
  const selected=match(name),profile=selected.profile,basis=profile?.basis||"g";
  const metadata={textName:name,textPortionEligible:!!(hasCount||measure||size),textQuantity:hasCount||measure||size?count:null,textMeasure:hasCount||measure||size?household:"",textSize:size,matchQuality:selected.quality,learnedMatch:!!selected.learned};
  const remembered=learnedPortion(name,profile,metadata.textMeasure,size,lessons);
  if(remembered!==null&&Number.isFinite(count))return {...measured(original,name,remembered*count,basis,profile,true),...metadata,learnedPortion:true,id:id()};
  const personalOrReference=profile?servingChoices(profile,basis).filter(p=>!p.id.startsWith("fixed-")&&[...(["pack","packet","can","tin"].includes(household)?["whole package","1 package","package"]:[]),household,"1 "+household,size,size+" "+household,"1 "+size+" "+household].filter(Boolean).some(l=>norm(l)===norm(p.label))):[];
  if(personalOrReference.length===1&&Number.isFinite(count))return {...measured(original,name,personalOrReference[0].amount*count,basis,profile,true),...metadata,id:id()};
  const matches=defaults.find(([pattern,unit])=>pattern.test(norm(name))&&(household===unit||household==="item"&&unit==="item"||household==="item"&&(!hasCount||unit==="cup")));
  if(matches&&Number.isFinite(count)){
   const [,unit,base,basis]=matches;let weight=base;
   if(/^bananas?$/.test(norm(name))&&unit==="item"&&size)weight=size==="small"?101:size==="large"?136:120;else if(size)weight*=size==="small"?.75:size==="large"?1.25:size==="heaped"?1.5:1;
   const m=match(name,basis);return {...measured(original,name,weight*count,basis,m.profile,true),...metadata,matchQuality:m.quality,learnedMatch:!!m.learned,id:id()};
  }
  if(!hasCount&&!measure&&!size){const prior=savedIngredientPortions({name,unit:basis,profile},presets);if(prior.length===1)return {...measured(original,name,prior[0].amount,basis,profile,true),...metadata,id:id()}}
  // Unknown amount remains blank, not zero or an invented weight. Keep the
  // user's original phrase visible in the editor for manual clarification.
  return {...measured(original,name,NaN,basis,profile,true),...metadata,id:id(),textQuantity:count,textMeasure:household};
 });
 const name=parts.join(" + ").slice(0,200);
 return {name,rows:supplementRows(rows,{...Object.fromEntries(LOCAL_NUTRITION_PROFILES.map(p=>[p.id,p])),...profiles})};
}
