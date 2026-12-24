// A reference is per finished serving, not per 100 g. A recipe model is
// separate; published values always win and unknown nutrients stay unknown.
import {hydrateIngredientRows,UK_FRIES_MODELS} from "./nutritionSeed.js";
const valid=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
import {EXTRA_NUTRIENTS} from "./nutrientGroups.js";
const fields=["kcal","protein","carbs","fat","fiber","sugar","saturated","sodium","monounsaturated","polyunsaturated","calcium","iron","magnesium","phosphorus","potassium","zinc","copper","manganese","selenium","vitaminA","vitaminC","vitaminD","vitaminE","vitaminK","b1","b2","b3","b5","b6","folate","b12","choline","cholesterol",...EXTRA_NUTRIENTS.map(([id])=>id)];
export function cleanReference(raw){const out={};for(const k of fields){const v=raw?.values?.[k];if(v==null||v==="")continue;const n=typeof v==="boolean"?NaN:Number(v);if(!valid(n))throw Error("Invalid reference value: "+k);out[k]=n}return {values:out,source:String(raw?.source||"").trim().slice(0,200),url:String(raw?.url||"").trim().slice(0,1000),quality:raw?.quality==="published"?"published":"reported",...(Number(raw?.weight)>0&&Number(raw.weight)<=10000?{weight:Number(raw.weight)}:{})}}
export function combineReference(calculation,reference){const ref=cleanReference(reference),out={...calculation,perServing:{...calculation.perServing},partial:{...calculation.partial},coverage:{...calculation.coverage},estimated:{...calculation.estimated},direct:{...calculation.direct},quality:{}};
 for(const k of fields){if(valid(out.perServing[k]))out.quality[k]=out.estimated[k]?"estimated":"calculated";else if(valid(out.partial[k]))out.quality[k]="partial";if(!valid(ref.values[k]))continue;out.perServing[k]=ref.values[k];delete out.partial[k];delete out.estimated[k];delete out.direct[k];out.quality[k]=ref.quality;if(ref.quality==="published")out.direct[k]=ref.values[k];else out.estimated[k]=1;}
 return out;
}
export const EMPTY_CALC={perServing:{},partial:{},coverage:{},estimated:{},direct:{},missing:[],ingredientCount:0,servings:1};
export const MEAL_MODELS=[{id:"mcplant-uk",name:"McDonald's McPlant (UK)",aliases:["mcplant","mc plant","mcdonalds","mcdonald's"],icon:"burger",sourceUrl:"https://www.mcdonalds.com/gb/en-gb/product/vegan-mcplant.html",reference:{values:{kcal:426,protein:19,carbs:40,fat:20,fiber:4.2,sugar:11,saturated:6.5,sodium:840},quality:"reported",source:"UK menu nutrition transcription (unverified; check current manufacturer data)",url:"https://mcd-menu.co.uk/mcplant/"},rows:[
 ["Plant-based Beyond-style patty",85,"plant based burger patty"],["Sesame burger bun",60,"hamburger bun sesame"],["Vegan cheese alternative",20,"vegan cheese"],["Lettuce",8,"lettuce raw"],["Tomato",15,"tomatoes raw"],["Onion",5,"onions raw"],["Pickles",7,"pickles cucumber"],["Ketchup",10,"catsup"],["Mustard",3,"mustard prepared"],["Vegan sandwich sauce",12,"vegan mayonnaise"]
 ]},...UK_FRIES_MODELS];
export function findMealModels(query){const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim(),q=norm(query),terms=q.split(" ").filter(Boolean);return q?MEAL_MODELS.filter(m=>{const n=norm([m.name,...m.aliases].join(" "));return terms.every(t=>n.includes(t))||[m.name,...m.aliases].some(x=>norm(x)===q)}):[]}
export function modelRows(model,id=()=>crypto.randomUUID()){return hydrateIngredientRows(model.rows.map(([name,amount,query])=>({id:id(),name,amount,unit:"g",profile:null,matchQuality:"equivalent",amountEstimated:true,lookupQuery:query,original:"Estimated portion and equivalent-food profile, not a manufacturer recipe"})))}
export function profileReference(profile,grams){const g=Number(grams);if(profile?.basis!=="g"||!Number.isFinite(g)||g<=0||g>10000)throw Error("Confirm the weight of one serving in grams");return {source:profile.source+" · "+profile.name,url:profile.url||"",quality:"reported",weight:g,values:Object.fromEntries(Object.entries(profile.nutrients||{}).filter(([k,n])=>fields.includes(k)&&valid(n)).map(([k,n])=>[k,n*g/100]))}}
// Bounded least squares with a weak penalty against changing initial quantities.
// Only target nutrients present in every component are used. This is a
// plausible model, not identification of the actual recipe.
export function fitCompositePortions(rows,reference,servings=1){const ref=cleanReference(reference),count=Number(servings);if(!Number.isFinite(count)||count<=0||!rows.length||rows.some(r=>r.unit!=="g"||r.profile?.basis!=="g"||!Number.isFinite(Number(r.amount))||Number(r.amount)<=0))throw Error("Match every ingredient and confirm gram amounts first");
 const keys=["kcal","protein","carbs","fat","fiber","sodium"].filter(k=>valid(ref.values[k])&&ref.values[k]>0&&rows.every(r=>valid(r.profile.nutrients?.[k])));
 if(keys.length<2)throw Error("At least two published or reported nutrient targets must be available for every ingredient");
 const initial=rows.map(r=>Number(r.amount)/count),values=initial.slice(),total=v=>v.reduce((a,b)=>a+b,0);
 const predict=(k,v)=>rows.reduce((sum,r,i)=>sum+r.profile.nutrients[k]*v[i]/100,0);
 const loss=v=>keys.reduce((n,k)=>n+((predict(k,v)-ref.values[k])/Math.max(ref.values[k],1))**2,0)+(ref.weight?((total(v)-ref.weight)/ref.weight)**2:0)+v.reduce((n,x,i)=>n+.035*((x-initial[i])/initial[i])**2,0);
 const before=loss(values);for(const rate of [.2,.1,.05,.02,.01])for(let pass=0;pass<12;pass++){let changed=false;for(let i=0;i<values.length;i++){const start=values[i];let best=loss(values),bestX=start;for(const sign of [-1,1]){values[i]=Math.min(initial[i]*1.6,Math.max(initial[i]*.5,start+sign*rate*initial[i]));const cost=loss(values);if(cost<best-1e-10){best=cost;bestX=values[i]}}values[i]=bestX;if(bestX!==start)changed=true}if(!changed)break;}
 return {rows:rows.map((r,i)=>({...r,amount:Math.round(values[i]*count*10)/10,amountEstimated:true,matchQuality:"equivalent"})),targets:keys,before,after:loss(values),residuals:Object.fromEntries(keys.map(k=>[k,predict(k,values)-ref.values[k]]))};
}

// Search relevance is not identity: candidates require explicit review.
export function rankIngredientCandidates(query,profiles,basis="g"){const words=s=>[...new Set(String(s||"").toLowerCase().replace(/\bsoya\b/g,"soy").replace(/\bbananas\b/g,"banana").replace(/\bblueberry\b/g,"blueberries").split(/[^a-z0-9]+/).filter(w=>w.length>1))],q=words(query);if(!q.length)return [];
 const simpleFruit=q.length===1&&["banana","blueberries"].includes(q[0]);
 return profiles.filter(p=>p?.basis===basis&&Object.keys(p.nutrients||{}).length).map(p=>{const n=words(p.name),overlap=q.filter(w=>n.includes(w)).length,alias=(p.aliases||[]).some(a=>words(a).join(" ")===q.join(" "));if(simpleFruit&&(!n.includes(q[0])||n.some(w=>!([q[0],"raw","fresh","flesh","only","peeled","unsweetened","frozen"].includes(w)))))return {p,score:-1};return {p,score:alias?2:overlap/q.length-.12*(n.length-overlap)/Math.max(n.length,1)}}).filter(x=>x.score>=.65).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.p)}
