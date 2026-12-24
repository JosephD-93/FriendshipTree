import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
const read=name=>readFileSync(new URL("./"+name,import.meta.url),"utf8");
test("map hierarchy keeps core controls available even in simplified view",()=>{
 const map=read("LocationManager.jsx"),adventure=read("AdventureViewer.jsx");
 for(const source of [map,adventure])parse(source,{sourceType:"module",plugins:["jsx"]});
 const primary=map.slice(map.indexOf("ft-map-primary-tools"),map.indexOf("ft-map-selection ft-location-row"));
 assert.match(primary,/Zoom in/);assert.match(primary,/Fit places/);assert.match(primary,/Add pin/);assert.match(primary,/Map tools/);
 assert.match(adventure,/Edit place &amp; boundary/);assert.match(adventure,/initialPlaceId=\{placeManager.id\}/);
 assert.match(adventure,/extraMapOptions=\{/);
 assert.ok(map.indexOf("<strong>Location boundary</strong>")<map.indexOf("People &amp; home links"));
 assert.match(map,/History &amp; data management/);
});
test("boundary and pin edits have explicit cancel, save and validation paths",()=>{
 const map=read("LocationManager.jsx");
 assert.match(map,/Redraw boundary/);assert.match(map,/Cancel drawing/);assert.match(map,/boundary:originalBoundary.current/);
 assert.match(map,/step="5"/);assert.match(map,/onMovePoint=\{moving\?/);
 assert.match(map,/locationClearance\(coords,draft\)<0/);
 assert.match(map,/Discard unsaved place changes/);
 assert.match(map,/Finish or cancel drawing before saving/);
});
