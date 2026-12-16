import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ROLES,contrastRatio} from "./appearance.js";
import {extractInspirationColours,generateInspirationTheme,INSPIRATION_STYLES,inspirationPreset} from "./inspirationTheme.js";
test("extracts dominant and accent colours while ignoring transparency",()=>{
 const sample=new Uint8ClampedArray([255,0,0,255,255,0,0,255,0,0,255,255,0,255,0,0]);
 assert.deepEqual(extractInspirationColours([sample]),["#ff0000","#0000ff"]);
 assert.deepEqual(extractInspirationColours([new Uint8Array([0,0,0,0])]),[]);
});
test("all styles produce valid accessible theme roles in both modes",()=>{
 for(const style of Object.keys(INSPIRATION_STYLES))for(const colours of [["#aaaaaa"],["#ffffff","#000000"],["#f74119","#84a9fe","#18c88a"]])for(const faithfulness of [0,70,100]){
  const theme=generateInspirationTheme(colours,{style,faithfulness});
  for(const mode of ["light","dark"]){const p=theme[mode];for(const [key] of ROLES)assert.match(p[key],/^#[0-9a-f]{6}$/i);
   for(const key of ["text","muted","accent"])for(const bg of ["background","surface","frame"])assert.ok(contrastRatio(p[key],p[bg])>=4.5,style+" "+mode+" "+key+" "+bg);}
 }
});
test("locked swatches preserve original colour and style changes theme",()=>{
 const colours=["#f74119","#84a9fe","#18c88a"],locked=[colours[0]];
 const a=generateInspirationTheme(colours,{style:"minimal",faithfulness:0,locked}),b=generateInspirationTheme(colours,{style:"maximal",faithfulness:0,locked});
 assert.equal(a.light.routine,colours[0]);assert.notDeepEqual(a,b);
});
test("export is limited to appearance fields",()=>{
 const colours=["#123456"],theme=generateInspirationTheme(colours);
 const x=inspirationPreset({name:"Example",colours,theme,style:"balanced",faithfulness:70,locked:[],display:{density:"balanced",text:100,rounding:10,privateData:"secret"},photos:["private"]});
 assert.equal(x.schemaVersion,1);assert.equal(x.palette.dark.accent,theme.dark.accent);assert.ok(!JSON.stringify(x).includes("private")&&!JSON.stringify(x).includes("secret"));
});
test("inspiration module stays within a conservative dependency-free source budget",()=>{
 const names=["inspirationTheme.js","InspirationStudio.jsx"];
 const total=names.reduce((n,name)=>n+readFileSync(new URL(name,import.meta.url)).byteLength,0);
 assert.ok(total<50*1024,"Inspiration source grew beyond 50 KiB; audit before raising budget");
 const ui=readFileSync(new URL("InspirationStudio.jsx",import.meta.url),"utf8");
 assert.doesNotMatch(ui,/fetch\(|https?:\/\//);
});
