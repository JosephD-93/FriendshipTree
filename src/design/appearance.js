import {DIMENSIONS} from "./balanceGeometry.js";
import {normalizeHex,normalizeSavedColours,MAX_CUSTOM_PALETTES,normalizeFamily,familyColour} from "./colourPickerModel.js";
// Shared semantic appearance tokens. Existing relationship and dimension colours are not changed.
export const ROLES = [
  ["background","Background"],["frame","Frame"],["surface","Surface"],["grid","Grid lines / borders"],
  ["text","Primary text"],["muted","Secondary text"],["accent","Accent"],
  ["routine","Routine"],["work","Work"],["social","Social"],["health","Health"]
];
const keys=ROLES.map(([key])=>key);
const tokens=values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
const preset=(name,dark,light)=>({name,dark:tokens(dark.split(" ")),light:tokens(light.split(" "))});
export const PRESETS={
  botanical:preset("Botanical","#101B17 #1B2C24 #283C32 #30443A #E8F0E9 #96ADA0 #88C7A3 #A8C6A2 #83B4B9 #CCAD88 #A6A1C4","#F5F7F4 #E5EEE7 #FFFFFF #D3E0D5 #18251F #52645A #34785A #A8C6A2 #83B4B9 #CCAD88 #A6A1C4"),
  nordic:preset("Nordic","#141C25 #202D3A #2C3C4B #344453 #E8EEF5 #98AABB #86B1C7 #9CB6AB #86B1C7 #C8B7A5 #A5A8CA","#F4F7FA #E3EAF1 #FFFFFF #CBD7E1 #182A3A #53677A #3A718D #9CB6AB #86B1C7 #C8B7A5 #A5A8CA"),
  pastel:preset("Pastel","#1C1925 #292637 #373347 #403B4E #F2EDF7 #B0A7BD #CBB4E8 #B9DCC5 #BBCFEF #F2D5AE #E3C1E4","#F9F5FC #EDE5F5 #FFFFFF #DDD3E8 #30253C #685B75 #765398 #B9DCC5 #BBCFEF #F2D5AE #E3C1E4"),
  jewel:preset("Jewel","#0C1622 #152638 #20354B #2A4055 #ECF4FA #94ACC1 #39C4A1 #36AC88 #4D93DB #D4A34B #9774D1","#F2F7FA #E1EAF0 #FFFFFF #CBD9E4 #12283A #48647B #08775C #36AC88 #4D93DB #D4A34B #9774D1"),
  earth:preset("Earth","#211D18 #302A23 #40382D #494034 #F3ECE1 #BAAD98 #BDA36B #889D72 #73918D #BE886D #A58B9E","#FAF6EF #EEE5D6 #FFFFFF #DED1BD #30261B #6D5D49 #806237 #889D72 #73918D #BE886D #A58B9E"),
  vibrant:preset("Vibrant","#101722 #1B2738 #26354A #344257 #F4F7FC #A3B1C5 #39DB98 #39DB98 #459FFF #FFCD55 #BA8DFF","#F5F8FC #E4ECF7 #FFFFFF #D0DAE8 #15243A #50627B #087A50 #39DB98 #459FFF #FFCD55 #BA8DFF")
};
const legacy=preset("Current appearance","#0F172A #1E293B #1E293B #334155 #E2E8F0 #94A3B8 #10B981 #83B69A #86B1C7 #CCAD88 #A6A1C4","#F8FAFC #FFFFFF #FFFFFF #E2E8F0 #1E293B #64748B #047857 #83B69A #86B1C7 #CCAD88 #A6A1C4");
const hex=v=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v);
function cleanTokens(input,base){return Object.fromEntries(keys.map(k=>[k,hex(input?.[k])?input[k]:base[k]]));}
export function normalizeAppearance(raw){
  const custom=Array.isArray(raw?.custom)?raw.custom.filter(x=>x&&typeof x.id==="string"&&x.id.startsWith("custom-")&&typeof x.name==="string").slice(0,MAX_CUSTOM_PALETTES).map(x=>({id:x.id,name:x.name.trim().slice(0,48)||"Custom palette",dark:cleanTokens(x.dark,PRESETS.botanical.dark),light:cleanTokens(x.light,PRESETS.botanical.light)})):[];
  const selected=typeof raw?.selected==="string"&&(Object.hasOwn(PRESETS,raw.selected)||custom.some(x=>x.id===raw.selected))?raw.selected:"legacy";
  const presentation=normalizePresentation(raw?.presentation);
  const categoryColours=Object.fromEntries(DIMENSIONS.flatMap(([id])=>{const color=normalizeHex(raw?.categoryColours?.[id]);return color?[[id,color]]:[]}));
  const savedColours=normalizeSavedColours(raw?.savedColours);
  const categoryFamily=normalizeFamily(raw?.categoryFamily);
  return {selected,custom,...(presentation?{presentation}:{}),...(Object.keys(categoryColours).length?{categoryColours}:{}),...(savedColours.length?{savedColours}:{}),...(categoryFamily!=="full"?{categoryFamily}:{}),...(["theme","monochrome"].includes(raw?.habitIconMode)?{habitIconMode:raw.habitIconMode}:{})};
}
export function resolvePalette(raw,darkMode){
  const a=normalizeAppearance(raw);
  const p=Object.hasOwn(PRESETS,a.selected)?PRESETS[a.selected]:a.custom.find(x=>x.id===a.selected)||legacy;
  return {...p[darkMode?"dark":"light"]};
}
export function contrastRatio(a,b){
  function luminance(c){if(!hex(c))return 0;const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;}
  const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export const onColour=c=>contrastRatio(c,"#101820")>=4.5&&contrastRatio(c,"#101820")>=contrastRatio(c,"#FFFFFF")?"#101820":contrastRatio(c,"#FFFFFF")>=4.5?"#FFFFFF":"#000000";

 // Optional presentation preferences keep old palette records byte-compatible
 // until a user explicitly enables the new visual controls.
export function normalizePresentation(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 return {strength:Number.isFinite(raw.strength)?Math.max(0,Math.min(100,Math.round(raw.strength))):100,placement:["outline","tinted","filled"].includes(raw.placement)?raw.placement:"filled"};
}
export const DESIGN_SCALE=Object.freeze({spaceSmall:4,space:8,spaceLarge:16,radiusSmall:6,radiusButton:10,radiusCard:14,radiusPanel:20,iconSmall:16,icon:20,iconLarge:24,touch:48,floating:52,body:14,caption:12,heading:18});
export function mixColour(a,b,t){
 if(!hex(a)||!hex(b))return hex(a)?a:"#64748B";
 const amount=Math.max(0,Math.min(1,Number.isFinite(t)?t:0));
 return "#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-amount)+parseInt(b.slice(i,i+2),16)*amount).toString(16).padStart(2,"0")).join("");
}
export function resolveDesignPalette(raw,darkMode,display){
 const a=normalizeAppearance(raw),p=resolvePalette(a,darkMode);
 return {...p,presentation:a.presentation||null,categoryColours:a.categoryColours||{},categoryFamily:a.categoryFamily||"full",habitIconMode:a.habitIconMode||"original",scale:resolveDisplayScale(display)};
}
export function identityColour(p,original){
 if(!p?.presentation||!hex(original))return original||p?.accent||"#64748B";
 return mixColour(p.accent,original,p.presentation.strength/100);
}
export function identityPaint(p,original){
 const color=identityColour(p,original),placement=p?.presentation?.placement||"filled",base=p?.surface||"#1E293B";
 const background=placement==="filled"?color:placement==="tinted"?mixColour(base,color,.22):base;
 const text=placement==="filled"?onColour(background):p?.text||onColour(background);
 return {color,background,text:contrastRatio(text,background)>=4.5?text:onColour(background)};
}
// Health meaning is fixed; choose light/dark variants by contrast, never theme hue.
export function healthStatusColours(background){
 const candidates={good:["#16703a","#68d495"],caution:["#87520b","#f5c368"],bad:["#b42332","#ff8585"]};
 return Object.fromEntries(Object.entries(candidates).map(([key,choices])=>[key,[...choices].sort((a,b)=>contrastRatio(b,background)-contrastRatio(a,background))[0]]));
}
export function designVariables(p){
 const s=p.scale||DESIGN_SCALE,health=healthStatusColours(p.surface||p.background);
 return {...Object.fromEntries(DIMENSIONS.map(([id])=>["--ft-life-area-"+id,categoryColour(p,id)])),"--ft-health-good":health.good,"--ft-health-caution":health.caution,"--ft-health-bad":health.bad,"--ft-ui-bg":p.background,"--ft-ui-frame":p.frame,"--ft-ui-surface":p.surface,"--ft-ui-grid":p.grid,"--ft-ui-text":p.text,"--ft-ui-muted":p.muted,"--ft-ui-accent":p.accent,"--ft-ui-on-accent":onColour(p.accent),"--ft-ui-space":s.space+"px","--ft-ui-radius":s.radiusButton+"px","--ft-ui-card-radius":s.radiusCard+"px","--ft-ui-icon":s.icon+"px","--ft-ui-icon-small":s.iconSmall+"px","--ft-ui-icon-large":s.iconLarge+"px","--ft-ui-radius-small":s.radiusSmall+"px","--ft-ui-space-small":s.spaceSmall+"px","--ft-ui-touch":s.touch+"px","--ft-ui-space-large":s.spaceLarge+"px","--ft-ui-body":s.body+"px","--ft-ui-caption":s.caption+"px","--ft-ui-heading":s.heading+"px","--ft-ui-panel-radius":s.radiusPanel+"px"};
}

 // Availability and completion colours carry meaning and are not identity hues.
export function calendarIdentityStyle(p,event,original){
 if(!p?.presentation||!event||event.activityKind||event.schoolDay||event.private||!hex(original))return {};
 const paint=identityPaint(p,original);
 return {background:paint.background,color:paint.text,borderLeft:"3px solid "+paint.color,"--event-color":paint.color,"--event-text":paint.text};
}

 // Device-local display settings: deliberately outside shared palette records.
export const DISPLAY_KEY="ft_display_appearance_v1";
export const DISPLAY_DEFAULTS=Object.freeze({density:"balanced",text:100,rounding:10});
export function normalizeDisplay(raw){
 const bounded=(v,lo,hi,fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,Math.round(v))):fallback;
 return {density:["compact","balanced","spacious"].includes(raw?.density)?raw.density:"balanced",text:bounded(raw?.text,90,125,100),rounding:bounded(raw?.rounding,0,20,10),...(raw?.shape==="pill"?{shape:"pill"}:{})};
}
export function readDisplay(storage){
 try{return normalizeDisplay(JSON.parse(storage.getItem(DISPLAY_KEY)))}catch{return normalizeDisplay(null)}
}
export function resolveDisplayScale(raw){
 const d=normalizeDisplay(raw),factor={compact:.8,balanced:1,spacious:1.25}[d.density],font=d.text/100,r=d.rounding;
 return {...DESIGN_SCALE,spaceSmall:Math.round(4*factor),space:Math.round(8*factor),spaceLarge:Math.round(16*factor),radiusSmall:d.shape==="pill"?12:Math.round(r*.6),radiusButton:d.shape==="pill"?999:r,radiusCard:d.shape==="pill"?28:Math.round(r*1.4),radiusPanel:d.shape==="pill"?32:Math.round(r*2),body:Math.round(14*font),caption:Math.round(12*font),heading:Math.round(18*font),touch:Math.max(DESIGN_SCALE.touch,Math.round(DESIGN_SCALE.touch*factor)),floating:Math.max(52,Math.round(52*factor)),fontFactor:font,densityFactor:factor};
}

// Portals mounted under document.body inherit the same semantic tokens as the app shell.
// Restore any previous inline values when the appearance owner unmounts.
export function applyDesignVariables(style,palette){
 const vars=designVariables(palette),previous=Object.keys(vars).map(key=>[key,style.getPropertyValue(key),style.getPropertyPriority(key)]);
 for(const [key,value] of Object.entries(vars))style.setProperty(key,value);
 return ()=>{for(const [key,value,priority] of previous){if(value)style.setProperty(key,value,priority);else style.removeProperty(key)}};
}

// Life category IDs are independent of task urgency, calendar activity types and stored relationships.
export function categoryBaseColour(p,id,original){return p?.categoryColours?.[id]||original||DIMENSIONS.find(d=>d[0]===id)?.[2]||p?.accent||"#64748B"}
export function categoryFamilyColour(p,id,original){const base=categoryBaseColour(p,id,original);return DIMENSIONS.some(d=>d[0]===id)?familyColour(p?.categoryFamily,base,{preserveNeutral:true}):base}
export function categoryColour(p,id,original){return identityColour(p,categoryFamilyColour(p,id,original))}
export function categoryPaint(p,id,original){return identityPaint(p,categoryFamilyColour(p,id,original))}
export function categoryView(p,id,dim){return dim?{...dim,color:categoryColour(p,id,dim.color)}:dim}

// Group identity uses the same family and individuality as life categories; saved hues are never rewritten.
export function groupColour(p,original){return identityColour(p,familyColour(p?.categoryFamily,original,{preserveNeutral:true}))}

 // Map identity is already resolved through the category family/strength; never apply it twice.
export function mapIdentityPaint(p,color,{category=false}={}){
 const placement=p?.presentation?.placement||(category?"outline":"filled");
 const base=p?.background||p?.surface||"#1E293B";
 // Narrow category rails always keep coloured lettering and a quiet background.
 // The same placement setting controls tint strength, without a solid colour wall.
 const opacity=category?(placement==="filled"?.22:placement==="tinted"?.10:0):(placement==="outline"?0:placement==="tinted"?.22:1);
 const background=opacity===1?color:opacity===0?base:mixColour(base,color,opacity);
 let text=!category&&placement==="filled"?onColour(background):color;
 const target=onColour(background);
 for(let step=1;contrastRatio(text,background)<4.5&&step<=10;step++)text=mixColour(color,target,step/10);
 if(contrastRatio(text,background)<4.5)text=target;
 return {color,background,text,fill:opacity===0?"none":color,fillOpacity:opacity};
}

// Use the displayed category hue, without rewriting saved list colours.
export function habitCardPaint(p,category){
 const color=normalizeHex(category)||p.health||p.accent;
 const placement=p.presentation?.placement||"outline";
 const background=mixColour(p.surface,color,placement==="filled"?.22:placement==="tinted"?.10:0);
 const text=contrastRatio(p.text,background)>=4.5?p.text:onColour(background);
 const muted=contrastRatio(p.muted,background)>=4.5?p.muted:text;
 return {color,background,text,muted,progressBackground:n=>mixColour(background,color,Math.max(0,Math.min(1,n))*.55)};
}
