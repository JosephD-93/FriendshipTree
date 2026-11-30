import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
const source=readFileSync(new URL("../App.jsx",import.meta.url),"utf8");
const ast=parse(source,{sourceType:"module",plugins:["jsx"]});
const found={};
const parent=new Map();
const prop=(node,key)=>node?.type==="ObjectExpression"?node.properties.find(p=>p.type==="ObjectProperty"&&(p.key.name===key||p.key.value===key))?.value:null;
const create=node=>node?.type==="CallExpression"&&node.callee?.type==="MemberExpression"&&node.callee.object.name==="React"&&node.callee.property.name==="createElement";
function visit(node,up){
 if(!node||typeof node!=="object"||typeof node.type!=="string")return;
 if(up)parent.set(node,up);
 if(create(node)){
   if(node.arguments[0]?.name==="CalendarPlannerV2")found.calendar=node;
   if(prop(node.arguments[1],"className")?.value==="ft-bottom-tabs")found.navigation=node;
   if(node.arguments[0]?.value==="svg"&&prop(node.arguments[1],"ref")?.name==="svgRef")found.map=node;
 }
 if(node.type==="LogicalExpression"&&node.operator==="&&"&&node.left.type==="BinaryExpression"&&node.left.operator==="==="&&node.left.left.name==="viewMode"&&node.left.right.value==="me"&&node.right.type==="CallExpression"&&node.right.callee.type==="ArrowFunctionExpression")found.overview=node;
 for(const value of Object.values(node)){
   if(Array.isArray(value))for(const item of value)visit(item,node);
   else visit(value,node);
 }
}
visit(ast,null);
test("Calendar mounts beside navigation, not inside the Map wrapper",()=>{
 assert.ok(found.calendar&&found.navigation&&found.map&&found.overview);
 const guard=parent.get(found.calendar);
 assert.equal(guard.left.left.name,"viewMode");
 assert.equal(guard.left.right.value,"calendar");
 assert.equal(parent.get(guard),parent.get(found.navigation));
 const mapGuard=parent.get(found.map);
 assert.equal(mapGuard.left.operator,"!==");
 assert.equal(mapGuard.left.right.value,"calendar");
 const wrapper=parent.get(mapGuard);
 for(const node of [found.calendar,found.overview]){
   for(let ancestor=parent.get(node);ancestor;ancestor=parent.get(ancestor))assert.notEqual(ancestor,wrapper,"Independent page must not be a child of the map wrapper");
 }
});
