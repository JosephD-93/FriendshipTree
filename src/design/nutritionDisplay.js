// Display preferences only; never modify stored nutrient values.
export const NUTRITION_ROUNDING={kcal:10,protein:2,carbs:5,fat:2,fiber:2,percent:2};
export const DEFAULT_NUTRITION_PINS=["kcal","macro","fiber"];
export const ROUND_OPTIONS={kcal:[1,5,10,25,50],protein:[1,2,5,10],carbs:[1,2,5,10],fat:[1,2,5,10],fiber:[.1,1,2,5],percent:[1,2,5]};
export function nutritionRounding(input={}){return Object.fromEntries(Object.entries(NUTRITION_ROUNDING).map(([id,value])=>[id,ROUND_OPTIONS[id].includes(input?.[id])?input[id]:value]))}
export function roundNutrient(value,id,prefs){if(typeof value!=="number"||!Number.isFinite(value))return null;const step=nutritionRounding(prefs)[id];return step?Number((Math.round(value/step)*step).toFixed(4)):Number(value.toFixed(3))}
export function macroShares(amounts){const ids=["protein","carbs","fat"],factors=[4,4,9];if(ids.some(id=>!Number.isFinite(amounts?.[id])||amounts[id]<0))return null;const energy=ids.map((id,i)=>amounts[id]*factors[i]),sum=energy.reduce((a,b)=>a+b,0);return sum>0?ids.map((id,i)=>({id,grams:amounts[id],percent:100*energy[i]/sum})):null}
export function nutrientDisplay(value,id,unit,prefs,{partial=false,estimated=false}={}){const rounded=roundNutrient(value,id,prefs);if(rounded===null)return "—";const step=nutritionRounding(prefs)[id];const display=rounded;return (partial?(estimated?"Known ≈ ":"Known: "):estimated?"≈ ":"")+display.toLocaleString("en-GB",{maximumFractionDigits:step===.1?1:3})+" "+unit}
