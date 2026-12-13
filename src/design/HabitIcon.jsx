import React,{memo,useEffect,useState} from "react";
import {habitIconPalette,remapHabitPixels} from "./habitIconColours.js";
const cache=new Map(),limit=384;
function renderGlyph(glyph,mode,palette){
 const key=JSON.stringify([glyph,mode,...habitIconPalette(palette)]);
 if(cache.has(key))return cache.get(key);
 try{
  const c=document.createElement("canvas");c.width=c.height=144;
  const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)return null;
  ctx.font='108px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';
  const m=ctx.measureText(glyph),w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  const scale=Math.min(1,126/Math.max(1,w,h));
  ctx.translate(72,72);ctx.scale(scale,scale);
  ctx.fillText(glyph,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  const pixels=ctx.getImageData(0,0,144,144);
  if(!pixels.data.some((v,i)=>i%4===3&&v>0))return null;
  remapHabitPixels(pixels.data,mode,palette);
  ctx.putImageData(pixels,0,0);
  const image=c.toDataURL("image/png");if(cache.size>=limit)cache.delete(cache.keys().next().value);cache.set(key,image);return image;
 }catch{return null}
}
export default memo(function HabitIcon({glyph,palette}){
 const mode=palette.habitIconMode||"original",key=JSON.stringify([glyph,mode,...habitIconPalette(palette)]);
 const [rendered,setRendered]=useState(null);
 useEffect(()=>{
  if(mode==="original"||!glyph)return;
  let active=true;
  const draw=()=>{if(active)setRendered({key,src:renderGlyph(glyph,mode,palette)})};
  // Draw after the emoji font is available. A failed raster keeps the original.
  if(document.fonts?.status==="loading")document.fonts.ready.then(draw,draw);else draw();
  return()=>{active=false};
 },[key]);
 const src=rendered?.key===key?rendered.src:null;
 return mode!=="original"&&src?<img alt="" aria-hidden="true" src={src} draggable={false} style={{width:"1.15em",height:"1.15em",objectFit:"contain",display:"inline-block",verticalAlign:"-.18em",pointerEvents:"none"}}/>:<span aria-hidden="true" style={mode==="monochrome"?{filter:"grayscale(1) contrast(1.5)"}:undefined}>{glyph}</span>;
});
