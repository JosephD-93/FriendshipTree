import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizeWidget,widgetGrid,moveAction,ACTIONS,ICON_PATHS,BOLTS} from "./widgetStudioModel.js";
test("grid clamps invalid configuration and filters duplicate/unknown actions",()=>{assert.deepEqual(normalizeWidget({columns:99,rows:0,gap:-1,size:200,shape:"bad",keys:["drink","bad","drink","migraine"]}),{columns:5,rows:1,gap:0,size:90,shape:"system",keys:["drink","migraine"]})});
test("small widgets page rather than shrink below target",()=>{const g=widgetGrid({columns:5,rows:5,keys:ACTIONS.map(([k])=>k)},180,140);assert.deepEqual([g.cols,g.rows,g.pages],[3,2,4]);assert.ok(g.edge>=44)});
test("order moves without mutating and all actions have artwork",()=>{const keys=["drink","meal","mood"];assert.deepEqual(moveAction(keys,"meal",-1),["meal","drink","mood"]);assert.deepEqual(keys,["drink","meal","mood"]);assert.ok(ACTIONS.every(([k])=>ICON_PATHS[k]||BOLTS[k]))});
