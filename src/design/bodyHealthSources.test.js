import test from "node:test";
import assert from "node:assert/strict";
import {healthBodyRows,mergeBody} from "./bodyComposition.js";
import {bodySessionRows,refreshBodyHealth,bodySourceAudit,HC_BODY_KEYS} from "./bodyHealthSources.js";
import {compositionRows} from "./bodyReferenceModel.js";
const t="2026-12-11T07:00:00Z",t2="2026-12-11T07:01:00Z",now=new Date("2026-12-14T12:00:00Z");
const rec=(key,value,sourceId="com.fitdays",startDate=t)=>healthBodyRows([{value,sourceId,startDate}],key)[0];
test("same known origin and exact timestamp permit a derived view; no raw mutation",()=>{
 const raw=[rec("weight",73.2),rec("fat",12.2),rec("waterMass",46.4),rec("bone",3.2),rec("lean",64.3)];
 const before=JSON.stringify(raw),view=compositionRows(raw,{height:178});
 assert.equal(view.length,1);assert.equal(view[0].components.length,5);assert.equal(view[0].values.lean,64.3);
 assert.ok(Math.abs(view[0].values.fatMass-8.9304)<1e-8);assert.ok(Math.abs(view[0].values.water-46.4/73.2*100)<1e-8);
 assert.ok(Math.abs(view[0].values.ffmi-64.3/1.78**2)<1e-8);assert.ok(Math.abs(view[0].values.bmi-73.2/1.78**2)<1e-8);
 assert.equal(JSON.stringify(raw),before);assert.equal(mergeBody(raw,raw).length,5);
 const audit=bodySourceAudit(raw,view,{states:{weight:{state:"available"}}});assert.equal(audit.find(r=>r.key==="weight").latest.calculated,false);assert.equal(audit.find(r=>r.key==="fatMass").latest.calculated,true);
 assert.equal(audit.find(r=>r.key==="waterMass").origins[0].name,"com.fitdays");
});
test("different origin, instant, unknown origin and conflicting data do not join",()=>{
 const weight=rec("weight",73.2),other=rec("fat",12,"other"),later=rec("fat",13,"com.fitdays",t2);
 assert.equal(bodySessionRows([weight,other,later]).length,3);
 assert.equal(bodySessionRows([weight,rec("weight",75),rec("fat",12)]).length,3);
 assert.equal(bodySessionRows([rec("weight",73,"Health Connect"),rec("fat",12,"Health Connect")]).length,2);
});
test("native audit reads only allowed types without prompting, distinguishes empty and denied",async()=>{
 const calls=[];const native={status:async()=>({supported:true,allowed:["weight","height","bone","waterMass"]}),authorize:async()=>{throw Error("must not prompt")},read:async({key})=>{calls.push(key);if(key==="waterMass")throw Error("provider failed");return {samples:key==="bone"?[]:[{sourceId:"fitdays",startDate:t,value:key==="height"?178:73.2}]}}};
 const r=await refreshBodyHealth({native,now});assert.deepEqual(calls,["weight","height","bone","waterMass"]);
 assert.equal(r.states.weight.state,"available");assert.equal(r.states.height.state,"available");assert.equal(r.states.fat.state,"permission");assert.equal(r.states.bone.state,"empty");assert.equal(r.states.waterMass.state,"error");assert.equal(r.data.length,2);
 assert.equal(r.data.find(x=>x.values.height).values.height,178);
});
test("explicit refresh requests read permissions; partial permissions do not block others",async()=>{
 let asked=0;const native={status:async()=>({supported:true,allowed:[]}),authorize:async()=>{asked++;return {supported:true,allowed:["lean","bmr"]}},read:async({key})=>({samples:[{sourceId:"scale",startDate:t,value:key==="lean"?64:1758}]})};
 const r=await refreshBodyHealth({native,request:true,now});assert.equal(asked,1);assert.equal(r.data.length,2);assert.equal(r.states.lean.state,"available");assert.equal(r.states.bmr.state,"available");assert.equal(Object.keys(r.states).length,HC_BODY_KEYS.length);
});
test("legacy reader normalizes metres and reports unavailable expanded types",async()=>{
 const legacy={checkAuthorization:async()=>({readAuthorized:["height","bodyFat"]}),readSamples:async({dataType})=>({samples:[{startDate:t,sourceId:"legacy",value:dataType==="height"?1.78:12.2}]})};
 const r=await refreshBodyHealth({legacy,now});assert.equal(r.mode,"legacy");assert.equal(r.data.find(v=>v.values.height).values.height,178);assert.equal(r.states.lean.state,"unsupported");assert.equal(r.states.weight.state,"permission");assert.equal(r.states.fat.state,"available");
});

test("ISO timestamp formatting duplicates collapse, but different precise instants remain distinct",()=>{
 const a=rec("weight",73.2,"com.fitdays","2026-12-11T07:00:00.000Z"),b=rec("weight",73.2);
 assert.equal(mergeBody([a],[b]).length,1);assert.equal(mergeBody([a],[rec("weight",74)]).length,2);
 const x=rec("weight",73,"com.fitdays","2026-12-11T07:00:00.123456Z"),y=rec("fat",12,"com.fitdays","2026-12-11T07:00:00.123457Z");
 assert.equal(bodySessionRows([x,y]).length,2);
 assert.equal(bodySessionRows([a,rec("fat",12)]).length,1);
});
