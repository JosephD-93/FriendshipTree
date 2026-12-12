import test from "node:test";
import assert from "node:assert/strict";
import {mapFabBounds,mapFabPosition,snapMapFab,clampMapFabTool} from "./mapFabLayout.js";
test("tablet landscape left navigation cannot cover the floating map button",()=>{
 const b=mapFabBounds(1280,800,{left:0,right:76,top:0,bottom:800,width:76,height:800});
 assert.equal(b.left,84);
 assert.equal(mapFabPosition(b,{edge:"left",offset:.3}).px,84);
 for(const edge of ["left","right","top","bottom"]){
  const p=mapFabPosition(b,{edge,offset:.99});
  assert.ok(p.px>=b.left&&p.px+52<=b.right&&p.py>=b.top&&p.py+52<=b.bottom);
 }
 assert.equal(snapMapFab(b,80,400).edge,"left");
 assert.equal(clampMapFabTool(b,12,20).x,84);
});
test("portrait bottom navigation and right-side navigation are respected",()=>{
 const portrait=mapFabBounds(400,800,{left:0,right:400,top:730,bottom:800,width:400,height:70});
 assert.equal(mapFabPosition(portrait,{edge:"bottom",offset:.5}).py,670);
 const right=mapFabBounds(1280,800,{left:1200,right:1280,top:0,bottom:800,width:80,height:800});
 assert.equal(mapFabPosition(right,{edge:"right",offset:.5}).px,1140);
});
