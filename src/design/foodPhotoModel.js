// Store only a reference and normalized crop, never image bytes in quick logs.
export const FULL_FOOD_CROP={left:0,top:0,right:0,bottom:0};
export function foodCrop(value){
 const clamp=n=>Math.max(0,Math.min(90,Math.round(Number(n)||0)));
 const left=clamp(value?.left),top=clamp(value?.top);
 return {left,top,right:Math.min(90-left,clamp(value?.right)),bottom:Math.min(90-top,clamp(value?.bottom)),...(value?.shape==="circle"?{shape:"circle"}:{})};
}
export function foodCropRect(value){
 const c=foodCrop(value);return {x:c.left/100,y:c.top/100,w:(100-c.left-c.right)/100,h:(100-c.top-c.bottom)/100};
}
export function journalFoodKey(key){if(typeof key!=="string"||!key||key.length>300||/[\x00-\x1f]/.test(key))throw Error("Invalid journal photo reference");return "journal:"+key;}
export function journalSourceKey(key){return typeof key==="string"&&key.startsWith("journal:")?key.slice(8):null;}
export function foodPhotoRef(key,crop){
 if(typeof key!=="string"||(!/^me_food_[a-zA-Z0-9_-]{1,120}$/.test(key)&&!(journalSourceKey(key)&&journalFoodKey(journalSourceKey(key))===key)))throw Error("Invalid food photo reference");
 return {key,crop:foodCrop(crop)};
}
export function linkedMealForPhoto(rows,key){return rows.find(row=>["meal","snack"].includes(row.kind)&&row.foodPhoto?.key===journalFoodKey(key))||null;}
export function attachFoodPhoto(rows,id,day,photo){
 let found=false;
 const next=rows.map(r=>{if(r.id!==id||r.day!==day||!["meal","snack"].includes(r.kind))return r;found=true;return {...r,foodPhoto:foodPhotoRef(photo.key,photo.crop)};});
 if(!found)throw Error("Meal not found; the original photo has been retained.");
 return next;
}
