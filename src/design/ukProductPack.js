// Open Food Facts UK subset import. Keep source records separate from other
// databases, retain attribution and require explicit nutrition basis.
import {openFoodProfile} from "./recipeNutrition.js";
export function parseUKProductPack(data){
 if(data?.schema!==1||data.source!=="Open Food Facts"||data.license!=="ODbL-1.0"||data.country!=="en:united-kingdom"||!Array.isArray(data.products)||data.products.length<1||data.products.length>30000)throw Error("Choose a valid Open Food Facts UK pack");
 const out={};
 for(const raw of data.products){
  const p=openFoodProfile(raw);
  if(!p||!Object.keys(p.nutrients).length)continue;
  // OFF's normalised _100g field is ambiguous for drinks. Preserve
  // unknown basis until the user checks their packaging.
  const basis=raw.basis==="g"||raw.basis==="ml"?raw.basis:null;
  out[p.id]={...p,basis,offline:true,detail:[p.detail,"UK product pack"].filter(Boolean).join(" · ")};
 }
 if(!Object.keys(out).length)throw Error("No usable UK product data");
 return out;
}
