import {MEAL_CHOICES,hasMealIcon} from "./mealIcons.js";
// Food identities, portions and collections are separate from consumption records.
export const FOOD_LIBRARY_KEY="ft_food_library_v1",FOOD_LIBRARY_EVENT="ft-food-library-changed";
export const GROUPS=[
 ["beans","Beans and legumes",3],["berries","Berries",1],["fruit","Other fruits",3],["cruciferous","Cruciferous vegetables",1],["greens","Leafy greens",2],["vegetables","Other vegetables",2],["flax","Flaxseed",1],["nuts","Nuts and seeds",1],["spices","Herbs and spices",1],["grains","Whole grains",3],["beverages","Beverages",5],
 ["eggs","Eggs"],["fish","Fish"],["shellfish","Shellfish"],["poultry","Poultry"],["meat","Red meat"],["processed","Processed meat"],["dairy","Dairy"],["refined","Refined grains"],["oils","Oils and fats"],["sugar","Added sugars"],["alcohol","Alcohol"]];
export const MEALS=MEAL_CHOICES;
export const defaultLibrary=()=>({visible:GROUPS.filter(g=>g[2]).map(g=>g[0]),ingredients:[],presets:[],drinkFavourites:[],collections:[]});
export function readFoodLibrary(storage=localStorage){try{const d=JSON.parse(storage.getItem(FOOD_LIBRARY_KEY)||"null");return {...defaultLibrary(),...d,visible:Array.isArray(d?.visible)?d.visible:defaultLibrary().visible,ingredients:Array.isArray(d?.ingredients)?d.ingredients:[],presets:Array.isArray(d?.presets)?d.presets:[],drinkFavourites:Array.isArray(d?.drinkFavourites)?d.drinkFavourites:[],collections:Array.isArray(d?.collections)?d.collections:[]}}catch{return defaultLibrary()}}
export function saveFoodLibrary(data,storage=localStorage){storage.setItem(FOOD_LIBRARY_KEY,JSON.stringify(data));if(typeof window!=="undefined")window.dispatchEvent(new Event(FOOD_LIBRARY_EVENT))}
export const toggleMember=(list,id)=>list.includes(id)?list.filter(x=>x!==id):[...list,id];
export const dailyDozen=()=>({id:"daily-dozen",name:"Daily Dozen (food and drink)",period:"day",source:"https://nutritionfacts.org/daily-dozen/",targets:Object.fromEntries(GROUPS.filter(g=>g[2]).map(([id,,target])=>[id,target]))});
export const positive=n=>Number.isFinite(Number(n))&&Number(n)>0;
export function mealSnapshot(preset,ingredients,scale=1){if(!positive(scale)||!preset?.name?.trim())throw Error("Choose a meal and valid portion");return {presetId:preset.id,iconId:preset.icon,ingredients:preset.ingredients.map(r=>{const item=ingredients.find(i=>i.id===r.id);if(!item||!positive(r.portions)||!positive(item.amount))throw Error("Check ingredient portions");return {id:item.id,name:item.name,group:item.group,amount:Number(item.amount)*Number(r.portions)*Number(scale),unit:item.unit,portions:Number(r.portions)*Number(scale),source:item.source||"manual",sourceKey:item.sourceKey||null}})}}
export function groupTotals(logs,from,to){const totals={};for(const log of logs){if(log.day<from||log.day>to)continue;for(const i of log.ingredients||[]){if(positive(i.portions)&&GROUPS.some(g=>g[0]===i.group))totals[i.group]=(totals[i.group]||0)+Number(i.portions)}if(log.kind==="drink"&&positive(log.ml)&&["coffee","tea","water","juice"].includes(log.drinkKey))totals.beverages=(totals.beverages||0)+Number(log.ml)/250}return totals}
export function collectionStart(day,period){if(period!=="week")return day;const d=new Date(day+"T12:00:00");d.setDate(d.getDate()-(d.getDay()+6)%7);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}

 // Names are independent of the icon type. A composed meal is one consumption
 // record; its sides are not separately counted as meals or invented nutrients.
export function namedMealComponents(main,sides=[]){
 const normalise=(value,role)=>{
  if(!value||!hasMealIcon(value.icon)||typeof value.name!=="string"||!value.name.trim())throw Error("Choose an icon and name each dish");
  return {iconId:value.icon,name:value.name.trim().slice(0,200),role};
 };
 if(!Array.isArray(sides)||sides.length>30)throw Error("Too many side dishes");
 const parts=[normalise(main,"main"),...sides.map(s=>normalise(s,"side"))];
 return {iconId:parts[0].iconId,components:parts,description:parts.map(x=>x.name).join(" + ")};
}
