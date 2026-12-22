// Source-specific reference measures. Never guess density or household weights.
const positive=v=>v!==null&&v!==""&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
export function usdaServingChoices(food){
 return (food?.foodPortions||[]).filter(p=>positive(p.gramWeight)).slice(0,60).map(p=>{
  const unit=p.measureUnit?.name;
  const name=p.portionDescription||[p.amount!=null?p.amount:"",unit&&unit!=="undetermined"?unit:"",p.modifier||""].filter(Boolean).join(" ")||"Recorded portion";
  return {grams:Number(p.gramWeight),unit:"g",label:name};
 });
}
export function packageServingChoices(p){
 const choices=[];
 for(const [quantity,unit,label] of [[p.serving_quantity,p.serving_quantity_unit,p.serving_size||"Label serving"],[p.product_quantity,p.product_quantity_unit,"Whole package"]]){
  const amount=positive(quantity),basis=String(unit||"").toLowerCase();
  if(amount&&["g","ml"].includes(basis))choices.push({amount,unit:basis,label:String(label).slice(0,100)});
 }
 return choices;
}
const KEY="ft_food_personal_servings_v1";
export function readPersonalServings(id,basis,storage=globalThis.localStorage){
 try{const all=JSON.parse(storage.getItem(KEY)||"{}");return (all[id]||[]).filter(p=>p.unit===basis&&positive(p.amount)&&p.label)}catch{return []}
}
export function savePersonalServing(id,basis,label,amount,storage=globalThis.localStorage){
 const n=positive(amount),name=String(label||"").trim().slice(0,80);
 if(!id||!["g","ml"].includes(basis)||!name||!n||n>10000)throw Error("Enter a name and measured weight or volume");
 const all=JSON.parse(storage.getItem(KEY)||"{}"),rows=Array.isArray(all[id])?all[id]:[];
 const next=[{label:name,amount:n,unit:basis},...rows.filter(p=>p.label!==name||p.unit!==basis)].slice(0,20);
 storage.setItem(KEY,JSON.stringify({...all,[id]:next}));return next;
}
