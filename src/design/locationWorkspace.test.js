import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
const source=readFileSync(new URL("./LocationManager.jsx",import.meta.url),"utf8");
const css=readFileSync(new URL("./LocationManager.css",import.meta.url),"utf8");
const ast=parse(source,{sourceType:"module",plugins:["jsx"]});
const nodes=[],parents=new Map();
function walk(node,parent){if(!node||typeof node!=="object"||typeof node.type!=="string")return;if(parent)parents.set(node,parent);if(node.type==="JSXElement")nodes.push(node);for(const val of Object.values(node)){if(Array.isArray(val))val.forEach(v=>walk(v,node));else walk(val,node)}}
walk(ast);
const tag=(n,name)=>n.openingElement.name.name===name;
const attr=(n,name)=>n.openingElement.attributes.find(a=>a.type==="JSXAttribute"&&a.name.name===name)?.value;
const byClass=cls=>nodes.find(n=>attr(n,"className")?.value===cls);
const inside=(child,parent)=>{for(let n=child;n;n=parents.get(n))if(n===parent)return true;return false};
test("tablet map panel contains only the plot; all import and tagging controls are in the side panel",()=>{
 const map=byClass("ft-location-map-pane"),side=byClass("ft-location-side-pane"),plot=nodes.find(n=>tag(n,"Plot"));
 assert.ok(map&&side&&plot);assert.ok(inside(plot,map));assert.equal(parents.get(map),parents.get(side));
 assert.ok(inside(byClass("ft-location-side-header"),side));assert.ok(inside(byClass("ft-location-row ft-place-editor-heading"),side));
 assert.ok(!inside(byClass("ft-location-side-header"),map));
});
test("map tools are collapsible and do not participate in the tablet canvas sizing",()=>{
 const tools=byClass("ft-map-tools");assert.ok(tools);assert.ok(attr(tools,"hidden"));
 for(const name of ["TownSearch","StreetRegions"])assert.ok(inside(nodes.find(n=>tag(n,name)),tools));
 assert.match(css,/\.ft-location-workspace \.ft-map-plot-workspace>\.ft-location-map:not\(\.ft-map-expanded\)\{flex:1 1 0;min-height:0;[^}]*position:relative/);
 assert.match(css,/\.ft-location-workspace \.ft-map-plot-workspace>\.ft-location-map:not\(\.ft-map-expanded\)>svg\{position:absolute;inset:0;width:100%;height:100%;max-height:none/);
 assert.match(css,/\.ft-map-plot-workspace>\.ft-map-tools\{position:absolute/);
});

test("location activity creator uses explicit palette colours and stacked fields in either window",()=>{const creator=readFileSync(new URL("./LocationActivityCreator.jsx",import.meta.url),"utf8"),detection=readFileSync(new URL("./ActivityDetection.jsx",import.meta.url),"utf8"),theme=readFileSync(new URL("./LocationActivityCreator.css",import.meta.url),"utf8");parse(creator,{sourceType:"module",plugins:["jsx"]});assert.match(creator,/style=\{locationActivityTheme\(palette\)\}/);assert.match(detection,/className="ft-location-activity-picker" style=\{locationActivityTheme\(palette\)\}/);assert.match(creator,/aria-pressed=\{kind===type\}/);assert.match(theme,/width:100%;min-width:0;max-width:100%;min-height:44px/);assert.match(theme,/background:var\(--lac-field\);color:var\(--lac-text\)/);assert.match(theme,/color:var\(--lac-on-accent\)/);});
