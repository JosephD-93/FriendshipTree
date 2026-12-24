// Generic recipe models, not measured manufacturer formulations.
// Weights sum to 100 g of the finished food. They are editable starting
// assumptions for food-group tracking, never a replacement nutrient source.
const normal=s=>String(s||"").toLowerCase().normalize("NFKC").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
export const PREPARED_COMPOSITIONS=[
 {id:"hummus",match:/^(?:hummus|houmous|hommus)(?: (?:commercial|plain|traditional|classic|original|standard|reduced fat|low fat|homemade|retail|with tahini))*$/,rows:[["Chickpeas cooked",65],["Tahini",12],["Olive oil",10],["Water",8],["Lemon, garlic and seasoning",5]]},
 {id:"margherita",match:/^(?:(?:pizza )?margherita(?: pomodori)?|margherita pizza|pizza cheese and tomato|pizza tomato and cheese)(?: (?:pizza|frozen|retail|baked|cooked|thin crust))*$/,rows:[["White bread pizza base",50],["Tomatoes",23],["Cheese",22],["Oil and seasoning",5]]},
 {id:"falafel",match:/^falafel(?: (?:cooked|commercial|fried|baked|retail|homemade))*$/,rows:[["Chickpeas cooked",72],["Onions",10],["Parsley and spices",5],["Oil",8],["Flour and seasoning",5]]},
 {id:"guacamole",match:/^guacamole(?: (?:commercial|plain|traditional|classic|retail|homemade))*$/,rows:[["Avocado",85],["Tomatoes",6],["Onions",4],["Lime and seasoning",5]]},
 {id:"baked-beans",match:/^(?:baked beans(?: in tomato sauce)?|beans baked in tomato sauce)(?: (?:canned|tinned|retail|heated))*$/,rows:[["White beans cooked",60],["Tomato sauce",35],["Sugar and seasoning",5]]},
 {id:"chickpea-curry",match:/^(?:chickpea curry|chana masala|curry chickpea)(?: (?:cooked|retail|homemade))*$/,rows:[["Chickpeas cooked",55],["Tomatoes",20],["Onions",12],["Water",7],["Oil and seasoning",6]]},
 {id:"lentil-dal",match:/^(?:lentil dhal|lentil dal|lentil dahl|dhal lentil|dal lentil|red lentil dhal)(?: (?:cooked|retail|homemade))*$/,rows:[["Lentils cooked",63],["Tomatoes",10],["Onions",10],["Water",12],["Oil and seasoning",5]]},
 {id:"lentil-soup",match:/^(?:lentil soup|soup lentil)(?: (?:canned|tinned|retail|homemade|prepared))*$/,rows:[["Lentils cooked",25],["Carrots",8],["Onions",7],["Water and stock",57],["Oil and seasoning",3]]},
 {id:"vegetable-soup",match:/^(?:vegetable soup|soup vegetable)(?: (?:canned|tinned|retail|homemade|prepared))*$/,rows:[["Carrots",13],["Tomatoes",12],["Onions",8],["Celery",7],["Water and stock",57],["Oil and seasoning",3]]},
 {id:"vegetable-curry",match:/^(?:vegetable curry|curry vegetable|mixed vegetable curry)(?: (?:cooked|retail|homemade))*$/,rows:[["Carrots",20],["Cauliflower",20],["Peppers",15],["Onions",10],["Tomatoes",15],["Water and sauce",15],["Oil and seasoning",5]]},
 {id:"porridge",match:/^(?:porridge|oatmeal)(?: (?:plain|cooked|made with water|with water))*$/,rows:[["Cooked oats",100]]},
 {id:"fruit-salad",match:/^(?:fruit salad|salad fruit)(?: (?:fresh|unsweetened))*$/,rows:[["Apples",30],["Grapes",25],["Pineapple",25],["Oranges",20]]}
];
export function preparedComposition(profile){
 const name=normal(profile?.name),model=PREPARED_COMPOSITIONS.find(m=>m.match.test(name));
 if(!model)return null;
 return {source:"Generic "+model.id.replace(/-/g," ")+" recipe estimate; not the actual product formulation",rows:model.rows.map(([name,grams])=>({name,grams}))};
}
// OFF explicit declared percentages only. Ignore percent_estimate (algorithmic),
// nested components (which would double-count), and unsupported percentages.
// Unspecified mass stays unknown, never redistributed among known ingredients.
export function declaredIngredientComposition(ingredients){
 if(!Array.isArray(ingredients)||!ingredients.length||ingredients.length>100)return null;
 const rows=[];let sum=0;
 for(const item of ingredients){
  const percent=item?.percent,name=String(item?.text||"").trim().slice(0,180);
  if(typeof percent!=="number"||!Number.isFinite(percent)||percent<=0||percent>100||!name)continue;
  // A declared compound ingredient is retained as a single row.
  rows.push({name,grams:percent});sum+=percent;
 }
 if(!rows.length||sum>100)return null;
 if(sum<100)rows.push({name:"Unspecified ingredients",grams:100-sum});
 return {rows,source:"Open Food Facts declared ingredient percentages; remaining mass unspecified"};
}

// TSV exports retain ingredient label text but not the structured ingredient
// array. Accept only explicit top-level percentages; never assume proportions
// from order, or add nested percentages to their parent.
export function declaredCompositionFromText(text){
 if(typeof text!=="string"||!text.trim()||text.length>3000)return null;
 const parts=[];let depth=0,start=0;
 for(let i=0;i<text.length;i++){const ch=text[i];if(ch==="("||ch==="[")depth++;else if(ch===")"||ch==="]"){if(--depth<0)return null}else if(ch===","&&depth===0&&!(/\d/.test(text[i-1]||"")&&/\d/.test(text[i+1]||""))){parts.push(text.slice(start,i));start=i+1}}
 if(depth!==0)return null;parts.push(text.slice(start));
 const rows=parts.flatMap(part=>{
  const m=part.trim().match(/^([^()[\]%]+?)\s*(?:\(\s*(\d+(?:[.,]\d+)?)\s*%\s*\)|(\d+(?:[.,]\d+)?)\s*%)$/);
  if(!m)return [];const name=m[1].replace(/^ingredients\s*:\s*/i,"").trim(),percent=Number((m[2]||m[3]).replace(",","."));
  return name&&percent>0&&percent<=100?[{text:name,percent}]:[];
 });
 const result=declaredIngredientComposition(rows);
 return result?{...result,source:"Declared ingredient percentages from label text; remaining mass unspecified"}:null;
}
