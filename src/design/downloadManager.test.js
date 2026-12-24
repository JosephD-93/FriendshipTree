import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
test("global settings expose shared resource manager",()=>{
 const app=read("../App.jsx"),sections=read("SettingsControls.jsx"),manager=read("DownloadManager.jsx");
 assert.ok(sections.includes('title:"Manage downloads"'));
 assert.ok(app.includes('React.createElement(SH,{k:"downloads"})')&&app.includes("React.createElement(DownloadManager,{palette:designPalette})"));
 assert.ok(manager.includes("storedRenderedPack()")&&manager.includes("listOfflinePacks()")&&manager.includes("prepareNutritionScanner({download})"));
 assert.ok(manager.includes("COMPLETE_PACK_URL")&&manager.includes("removeRenderedPack()")&&manager.includes("removePack()"));
 assert.ok(manager.includes("Shared by blood reports and food labels"));
 assert.ok(manager.includes("checkScanner(false)")&&manager.includes("checkScanner(true)"));
 assert.match(manager,/<NutritionDatabaseSettings downloadsOnly/);
 assert.match(read("nutritionLabelScanner.js"),/scanner.prepare\(\{download\}\)/);
 for(const name of ["DownloadManager.jsx","SettingsControls.jsx","NutritionDatabaseSettings.jsx"])parse(read(name),{sourceType:"module",plugins:["jsx"]});
});
