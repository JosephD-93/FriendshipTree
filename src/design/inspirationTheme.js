import {contrastRatio, mixColour, ROLES} from "./appearance.js";

const valid=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const hex=xs=>"#"+xs.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,"0")).join("");
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const wrap=h=>(h%360+360)%360;
function hsl(c){
 const [r,g,b]=rgb(c).map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
 let h=0;if(d)h=max===r?60*((g-b)/d):max===g?60*((b-r)/d+2):60*((r-g)/d+4);
 return [wrap(h),d?d/(1-Math.abs(2*l-1)):0,l];
}
function fromHsl(h,s,l){
 h=wrap(h);s=clamp(s,0,1);l=clamp(l,0,1);
 const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))};
 return hex([f(0),f(8),f(4)]);
}
export const INSPIRATION_STYLES={
 minimal:{label:"Minimal",s:.45,offsets:[0,15,-15,30],strength:35,placement:"outline"},
 earthy:{label:"Earthy",s:.65,offsets:[0,30,-30,60],strength:65,placement:"tinted"},
 pastel:{label:"Pastel",s:.65,offsets:[0,30,120,240],strength:70,placement:"tinted"},
 industrial:{label:"Industrial",s:.35,offsets:[0,180,15,195],strength:50,placement:"outline"},
 balanced:{label:"Balanced",s:.8,offsets:[0,30,150,210],strength:75,placement:"tinted"},
 vibrant:{label:"Vibrant",s:1.15,offsets:[0,120,240,180],strength:100,placement:"filled"},
 maximal:{label:"Maximal",s:1.3,offsets:[0,90,180,270],strength:100,placement:"filled"}
};
// Equal weight per photo; discard transparent pixels and separate similar swatches.
export function extractInspirationColours(samples,limit=6){
 const buckets=new Map();
 for(const data of samples.slice(0,8)){
  const local=new Map();let count=0;
  for(let i=0;i+3<data.length;i+=4){
   if(data[i+3]<128)continue;
   const r=data[i],g=data[i+1],b=data[i+2],key=(r>>4)*256+(g>>4)*16+(b>>4);
   const q=local.get(key)||[0,0,0,0];q[0]++;q[1]+=r;q[2]+=g;q[3]+=b;local.set(key,q);count++;
  }
  for(const [key,q] of local){const v=buckets.get(key)||[0,0,0,0];for(let j=0;j<4;j++)v[j]+=q[j]/count;buckets.set(key,v)}
 }
 const ranked=[...buckets.values()].map(([w,r,g,b])=>({w,c:[r/w,g/w,b/w]})).sort((a,b)=>b.w-a.w);
 const chosen=[];for(const x of ranked){if(chosen.every(y=>distance(y,x.c)>=44))chosen.push(x.c);if(chosen.length>=limit)break;}
 return chosen.map(hex);
}
function ensure(c,surfaces,minimum=4.5){
 const targets=["#000000","#ffffff"].sort((a,b)=>Math.min(...surfaces.map(s=>contrastRatio(b,s)))-Math.min(...surfaces.map(s=>contrastRatio(a,s))));
 for(let i=0;i<=20;i++){const candidate=mixColour(c,targets[0],i/20);if(surfaces.every(s=>contrastRatio(candidate,s)>=minimum))return candidate;}
 return targets[0];
}
export function generateInspirationTheme(colours,{style="balanced",faithfulness=70,locked=[]}={}){
 const input=colours.filter(valid).slice(0,6);if(!input.length)throw Error("Choose at least one colour");
 const cfg=Object.hasOwn(INSPIRATION_STYLES,style)?INSPIRATION_STYLES[style]:INSPIRATION_STYLES.balanced;
 const faith=Number.isFinite(faithfulness)?clamp(faithfulness,0,100)/100:.7;
 const anchor=input.find(c=>hsl(c)[1]>.12)||input[0], [baseHue,baseSat]=hsl(anchor);
 const ordered=[...input.filter(c=>locked.includes(c)),...input.filter(c=>!locked.includes(c))];
 const swatches=Array.from({length:5},(_,i)=>{
  const src=ordered[i%ordered.length];if(locked.includes(src))return src;
  const [h,s,l]=hsl(src),target=wrap(baseHue+cfg.offsets[i%cfg.offsets.length]),delta=wrap(target-h+180)-180;
  return fromHsl(h+delta*(1-faith),s*(faith+(1-faith)*cfg.s),l);
 });
 const palette=dark=>{
  const sat=Math.min(baseSat,.45)*(style==="minimal"?.2:style==="maximal"?.8:.45);
  const background=fromHsl(baseHue,sat,dark?.085:.96),frame=fromHsl(baseHue,sat,dark?.12:.91),surface=fromHsl(baseHue,sat,dark?.16:.985);
  const surfaces=[background,frame,surface];
  return {background,frame,surface,grid:fromHsl(baseHue,sat,dark?.28:.78),
   text:ensure(fromHsl(baseHue,.12,dark?.94:.12),surfaces),
   muted:ensure(fromHsl(baseHue,.16,dark?.73:.35),surfaces),
   accent:ensure(swatches[4],surfaces),routine:swatches[0],work:swatches[1],social:swatches[2],health:swatches[3]};
 };
 return {dark:palette(true),light:palette(false),presentation:{strength:cfg.strength,placement:cfg.placement}};
}
export function inspirationPreset({name,colours,style,faithfulness,locked,theme,display}){
 const cleanPalette=p=>Object.fromEntries(ROLES.map(([k])=>[k,p[k]]));
 return {schemaVersion:1,kind:"friendshiptree-appearance-inspiration",name:String(name||"Inspiration").slice(0,48),
  inspiration:{colours:colours.filter(valid).slice(0,6),style,faithfulness,locked:locked.filter(c=>valid(c)&&colours.includes(c))},
  palette:{dark:cleanPalette(theme.dark),light:cleanPalette(theme.light)},presentation:{...theme.presentation},
  deviceDisplay:{density:display.density,text:display.text,rounding:display.rounding,...(display.shape==="pill"?{shape:"pill"}:{})}};
}
