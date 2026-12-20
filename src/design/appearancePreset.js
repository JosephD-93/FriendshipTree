import {ROLES,normalizeAppearance,resolvePalette,normalizeDisplay,normalizePresentation,contrastRatio} from "./appearance.js";
import {DIMENSIONS} from "./balanceGeometry.js";
import {MAX_CUSTOM_PALETTES,COLOUR_FAMILIES} from "./colourPickerModel.js";
const hex=s=>typeof s==="string"&&/^#[0-9a-f]{6}$/i.test(s),obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const palette=p=>{if(!obj(p)||ROLES.some(([k])=>!hex(p[k])))throw Error("A complete light and dark palette is required");return Object.fromEntries(ROLES.map(([k])=>[k,p[k].toUpperCase()]));};
const allowedCategories=v=>Object.fromEntries(DIMENSIONS.flatMap(([id])=>hex(v?.[id])?[[id,v[id].toUpperCase()]]:[]));
export function exportAppearancePreset(raw,display,name,includeDisplay=false){
 const a=normalizeAppearance(raw);
 return {schemaVersion:1,kind:"friendshiptree-appearance-preset",name:String(name||"My palette").trim().slice(0,48)||"My palette",palette:{dark:resolvePalette(a,true),light:resolvePalette(a,false)},presentation:a.presentation||null,categoryColours:a.categoryColours||{},categoryFamily:a.categoryFamily||"full",habitIconMode:a.habitIconMode||"original",...(includeDisplay?{deviceDisplay:normalizeDisplay(display)}:{})};
}
export function parseAppearancePreset(text){
 if(typeof text!=="string"||text.length>128*1024)throw Error("Choose a preset JSON file under 128 KB");
 let v;try{v=JSON.parse(text)}catch{throw Error("This is not valid preset JSON")}
 if(!obj(v)||v.schemaVersion!==1||!["friendshiptree-appearance-preset","friendshiptree-appearance-inspiration"].includes(v.kind))throw Error("Unsupported FriendshipTree appearance preset");
 const out={name:typeof v.name==="string"?v.name.trim().slice(0,48)||"Imported palette":"Imported palette",dark:palette(v.palette?.dark),light:palette(v.palette?.light)};
 if(Object.hasOwn(v,"presentation")){if(v.presentation!==null&&(!obj(v.presentation)||!Number.isFinite(v.presentation.strength)||v.presentation.strength<0||v.presentation.strength>100||!["outline","tinted","filled"].includes(v.presentation.placement)))throw Error("Invalid colour presentation");out.presentation=normalizePresentation(v.presentation);}
 if(Object.hasOwn(v,"categoryColours")){if(!obj(v.categoryColours)||Object.entries(v.categoryColours).some(([id,c])=>!DIMENSIONS.some(d=>d[0]===id)||!hex(c)))throw Error("Invalid category colour");out.categoryColours=allowedCategories(v.categoryColours);}
 if(Object.hasOwn(v,"categoryFamily")){if(typeof v.categoryFamily!=="string"||!Object.hasOwn(COLOUR_FAMILIES,v.categoryFamily))throw Error("Invalid colour family");out.categoryFamily=v.categoryFamily;}
 if(Object.hasOwn(v,"habitIconMode")){if(!["original","theme","monochrome"].includes(v.habitIconMode))throw Error("Invalid habit icon mode");out.habitIconMode=v.habitIconMode;}
 if(obj(v.deviceDisplay))out.deviceDisplay=normalizeDisplay(v.deviceDisplay);
 return out;
}
export function appearanceWithPreset(raw,preset,id){
 const a=normalizeAppearance(raw);if(a.custom.length>=MAX_CUSTOM_PALETTES)throw Error("Custom palette limit reached");
 if(typeof id!=="string"||!id.startsWith("custom-")||a.custom.some(p=>p.id===id))throw Error("Invalid palette identity");
 const next={...a,selected:id,custom:[...a.custom,{id,name:preset.name,dark:palette(preset.dark),light:palette(preset.light)}]};
 for(const k of ["presentation","categoryColours","categoryFamily","habitIconMode"])if(Object.hasOwn(preset,k))next[k]=preset[k];
 return normalizeAppearance(next);
}
export function presetContrastWarning(preset){return ["dark","light"].some(mode=>["text","muted","accent"].some(k=>["background","frame","surface"].some(bg=>contrastRatio(preset[mode][k],preset[mode][bg])<4.5)));}
