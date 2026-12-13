import {normalizeHex} from "./colourPickerModel.js";
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const rgb=hex=>{const c=normalizeHex(hex)||"#808080";return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16))};
const lum=(r,g,b)=>(.2126*r+.7152*g+.0722*b)/255;
const blend=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*clamp(t)));
// Use several semantic palette colours, not one tint across the entire glyph.
// Adjacent hue families blend smoothly, avoiding visible bands in gradients.
const anchors=[[0,"social"],[32,"social"],[60,"accent"],[115,"routine"],[175,"work"],[220,"work"],[275,"health"],[315,"health"],[360,"social"]];
function hue(r,g,b,max,d){if(!d)return 0;const h=max===r?(g-b)/d:max===g?(b-r)/d+2:(r-g)/d+4;return (h*60+360)%360}
export function habitIconPalette(p){return ["social","accent","routine","work","health","text","background"].map(k=>normalizeHex(p[k])||"#808080")}
export function remapHabitPixels(data,mode,p){
 if(mode!=="theme"&&mode!=="monochrome")return data;
 const shades=Object.fromEntries(["social","accent","routine","work","health"].map(k=>[k,rgb(p[k])]));
 // Contrast stretch using opaque pixels only, not antialiased edges.
 const hist=new Uint32Array(256);let total=0;
 if(mode==="monochrome")for(let i=0;i<data.length;i+=4){if(data[i+3]>=200){hist[Math.round(lum(data[i],data[i+1],data[i+2])*255)]++;total++}}
 const percentile=q=>{let n=0;for(let j=0;j<256;j++){n+=hist[j];if(n>=Math.max(1,total*q))return j/255}return 1};
 const low=total?percentile(.04):0,high=total?percentile(.96):1;
 // A minimum span prevents flat-colour glyphs turning into a black/white patch.
 const span=Math.max(.35,high-low),middle=(low+high)/2;
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const r=data[i],g=data[i+1],b=data[i+2],y=lum(r,g,b);
  let result;
  if(mode==="monochrome"){
   const t=clamp((y-middle)/span+.5);
   const v=Math.round(18+224*(t*t*(3-2*t)));
   result=[v,v,v];
  }else{
   const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,s=max?d/max:0,h=hue(r,g,b,max,d);
   let j=0;while(j<anchors.length-2&&h>anchors[j+1][0])j++;
   const [ha,ka]=anchors[j],[hb,kb]=anchors[j+1];
   const base=blend(shades[ka],shades[kb],(h-ha)/(hb-ha));
   // Preserve near-neutral highlights, shadows, outlines and fine detail.
   const neutral=[Math.round(y*255),Math.round(y*255),Math.round(y*255)];
   const value=max/255;
   const toned=value<.7?blend([12,12,12],base,value/.7):blend(base,[250,250,250],(value-.7)/.3*.45);
   result=blend(neutral,toned,clamp((s-.06)/.28));
  }
  data[i]=result[0];data[i+1]=result[1];data[i+2]=result[2];
 }
 return data;
}
