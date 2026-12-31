import test from "node:test";
import assert from "node:assert/strict";
import {buildSync} from "esbuild";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
const require=createRequire(import.meta.url);
test("embedded Add Task editor renders actual fields and template dropdown without a second portal",()=>{
 const result=buildSync({stdin:{contents:`
 import React from "react";
 import {renderToStaticMarkup} from "react-dom/server";
 import {TaskDetails} from "./TaskOrganiser.jsx";
 import {newTask} from "./taskOrganiser.js";
 export function render(){
  const day="2026-12-02";
  return renderToStaticMarkup(React.createElement(TaskDetails,{embedded:true,task:{...newTask("","plan",day,"new"),preferred:day,scheduledDay:day},palette:{},onCancel:()=>{},onSave:()=>{}}));
 }
 `,resolveDir:fileURLToPath(new URL(".",import.meta.url)),loader:"jsx"},bundle:true,write:false,platform:"node",format:"cjs",external:["react","react-dom","react-dom/server"],loader:{".css":"empty"},logLevel:"silent"});
 const mod={exports:{}};
 new Function("require","module","exports",result.outputFiles[0].text)(require,mod,mod.exports);
 const html=mod.exports.render();
 assert.match(html,/Task name/);assert.match(html,/Activity template/);assert.match(html,/One-off task/);assert.match(html,/Save task/);assert.match(html,/Back/);assert.match(html,/disabled=""/);assert.doesNotMatch(html,/ft-task-overlay/);
});

test("opening a journal photo renders the actual face tagger with grouped people and Stack controls",()=>{
 const result=buildSync({stdin:{contents:`
 import React from "react";
 import {renderToStaticMarkup} from "react-dom/server";
 import PhotoFaceTagger from "./PhotoFaceTagger.jsx";
 export function render(){return renderToStaticMarkup(React.createElement(PhotoFaceTagger,{photo:{key:"photo",dataUrl:"data:image/png;base64,AAE=",taggedNodeIds:["a"],faceTags:[{personId:"a",x:.4,y:.5}]},people:[{id:"hub",type:"hub",label:"Friends"},{id:"a",type:"friend",label:"Alex",primaryGroup:"hub"}],onTagPhoto:async()=>{},stamp:"15:04"}));}
 `,resolveDir:fileURLToPath(new URL(".",import.meta.url)),loader:"jsx"},bundle:true,write:false,platform:"node",format:"cjs",external:["react","react-dom","react-dom/server"],loader:{".css":"empty"},logLevel:"silent"});
 const mod={exports:{}};new Function("require","module","exports",result.outputFiles[0].text)(require,mod,mod.exports);
 const html=mod.exports.render();assert.match(html,/Tag people/);assert.match(html,/Friends/);assert.match(html,/Tagged Alex/);assert.match(html,/Stack/);assert.match(html,/15:04/);
});

test("compact daily reflection controls render only their titles, without secondary wording",()=>{
 const result=buildSync({stdin:{contents:`
 import React from "react";import {renderToStaticMarkup} from "react-dom/server";import DailyReviewPanel from "./DailyReviewPanel.jsx";
 export function render(){globalThis.localStorage={getItem:()=>null,setItem:()=>{}};try{return renderToStaticMarkup(React.createElement(DailyReviewPanel,{selectedDay:"2026-12-20",compact:true}));}finally{delete globalThis.localStorage;}}
 `,resolveDir:fileURLToPath(new URL(".",import.meta.url)),loader:"jsx"},bundle:true,write:false,platform:"node",format:"cjs",external:["react","react-dom","react-dom/server"],loader:{".css":"empty"},logLevel:"silent"});
 const mod={exports:{}};new Function("require","module","exports",result.outputFiles[0].text)(require,mod,mod.exports);const html=mod.exports.render();assert.match(html,/>Intentions<\/strong>/);assert.match(html,/>Review<\/strong>/);assert.doesNotMatch(html,/Set intention|Reflect on today|Review saved|<small/);assert.equal((html.match(/aria-expanded="false"/g)||[]).length,2);
});

test("existing non-shopping task editor uses the shared activity sheet and collapsible detail controls",()=>{const source=require("node:fs").readFileSync(new URL("./TaskOrganiser.jsx",import.meta.url),"utf8");assert.match(source,/className="ft-event-sheet" role="dialog" aria-label="Task details"/);assert.match(source,/aria-label="Choose task dates"/);assert.match(source,/aria-label="Life categories"/);assert.match(source,/templateOpen&&<TaskTemplateFields/);});

test("task cards have one sorting grip and no redundant side icon",()=>{const source=require("node:fs").readFileSync(new URL("./TaskOrganiser.jsx",import.meta.url),"utf8");const row=source.slice(source.indexOf("function TaskRow("),source.indexOf("export default function TaskOrganiser"));assert.match(row,/<TaskDragHandle/);assert.match(row,/ft-task-check/);assert.doesNotMatch(row,/ft-task-handle/);});
