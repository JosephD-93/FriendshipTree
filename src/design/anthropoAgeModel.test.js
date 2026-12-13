import test from "node:test";
import assert from "node:assert/strict";
import {anthropoAge,ageModels,historyComparison} from "./anthropoAgeModel.js";
const fixtures=[["men","White",32,23.1,.49,31.802771186097942],["women","Other",71,35.8,.57,64.47399737316519],["men","Black",52,28.4,.43,40.91518269433233]];
test("JS port agrees with verified exported coefficients for fixed synthetic cases",()=>{
 for(const [sex,group,age,bmi,whr,expected] of fixtures){for(const height of [155,178,182]){const v=anthropoAge({sex,group,age,height,weight:bmi*(height/100)**2,waist:whr*height});assert.ok(Math.abs(v-expected)<1e-8);}}
});
test("no demographic guess or out-of-range extrapolation",()=>{
 const p={sex:"men",group:"White",age:32,height:178,weight:73,waist:80};
 assert.ok(Number.isFinite(anthropoAge(p)));
 for(const edits of [{group:""},{group:"unknown"},{sex:""},{age:19},{age:null},{waist:""},{waist:60},{weight:30}])assert.equal(anthropoAge({...p,...edits}),null);
});
test("age history does not join different dates or discard earlier complete models",()=>{
 const data={dob:"1990-01-01",sex:"men",assessments:[{id:"a",date:"2025-01-01",modelSex:"men",anthroGroup:"White",height:178,weight:73,waist:80,rhr:60,frequency:1,intensity:2,duration:.75},{id:"b",date:"2026-01-01",weight:74},{id:"c",date:"2026-02-01",anthro:36}],blood:[]};
 const h=ageModels(data,[{id:"scale",localTime:"2025-01-01T07:00",values:{age:31},source:"Fitdays export"}]);
 assert.equal(h.anthro.length,2);assert.equal(h.anthro[0].date,"2025-01-01");assert.equal(h.anthro[1].source,"Manually recorded S-AnthropoAge");
 assert.equal(h.hunt.length,1);assert.equal(h.fitdays[0].delta,-4);assert.equal(h.pheno.length,0);
 assert.equal(historyComparison(h.anthro).change,0-h.anthro[0].delta);
});
test("bounded results and same-day comparisons are not exact changes",()=>{
 assert.equal(historyComparison([{date:"2025-01-01",delta:null},{date:"2026-01-01",delta:2}]),null);
 assert.equal(historyComparison([{date:"2025-01-01",delta:2},{date:"2025-01-01",delta:3}]),null);
 assert.equal(historyComparison([{date:"2025-01-01",delta:3},{date:"2026-01-01",delta:1}]).change,-2);
});
