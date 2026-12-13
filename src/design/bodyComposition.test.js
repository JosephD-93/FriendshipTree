import test from "node:test";import assert from "node:assert/strict";import {parseFitdaysRows,fitdaysTime,mergeBody,healthBodyRows,metricHistory,derivedComposition} from "./bodyComposition.js";
const header=["Time","Weight","BMI","Body Fat","Fat Mass","Muscle Rate","Muscle Mass","Skeletal Muscle","Bone Mass","Protein","Protein Mass","Body Water","Water Weight","Subcutaneous Fat","Visceral Fat","Body Age","WHR","BMR","Fat-free Body Weight","Ideal Body Weight","Obesity Level","Body Type"];
test("Fitdays export shape, missing values, repeated timestamps and repeat imports",()=>{const a=["Dec.11,2026 07:00","73.2kg","23.1","12.2%","8.9kg","83.4%","61.1kg","56.7%","3.2kg","20.0%","14.7kg","63.4%","46.4kg","10.4%","6.1","31","--","1758kcal","64.3kg","69.7kg","Standard","Muscle"];const b=[a[0],"73.3kg"];const r=parseFitdaysRows([header,a,b,["bad","73kg"]]);assert.equal(r.records.length,2);assert.equal(r.skipped,1);assert.equal(r.records[0].values.fat,12.2);assert.equal(r.records[0].values.whr,undefined);assert.equal(r.records[1].values.fat,undefined);assert.equal(mergeBody(r.records,r.records).length,2);assert.equal(fitdaysTime("Feb.30,2026 09:00"),null);});
test("health records remain distinct while equivalent imported points are deduplicated for charts",()=>{const r=parseFitdaysRows([header,["Dec.11,2026 07:00","73.2kg","23.1","12.2%"]]).records;const time=new Date(2026,11,11,7,0).toISOString();const hc=healthBodyRows([{startDate:time,value:73.2},{startDate:time,value:74}],"weight");const all=mergeBody(r,hc);assert.equal(all.length,3);assert.equal(metricHistory(all,"weight").length,2);assert.ok(Math.abs(derivedComposition(r[0]).fatMass-8.9304)<.0001);});

import {bodyDailyHistory,bodyTrend} from "./bodyComposition.js";
test("body trends weight each date equally and preserve missing metric values",()=>{
 const row=(day,time,weight)=>({id:day+time,localTime:day+"T"+time+":00",source:"Fitdays export",values:{weight}});
 const rows=[row("2026-11-01","07:00",70),row("2026-11-02","07:00",71),row("2026-11-03","07:00",72),row("2026-12-01","07:00",73),row("2026-12-01","08:00",74),row("2026-12-02","07:00",75),row("2026-12-03","07:00",76)];
 assert.equal(bodyDailyHistory(rows,"weight").length,6);
 const t=bodyTrend(rows,"weight",30);assert.equal(t.n,3);assert.equal(t.priorN,3);assert.equal(t.mean,75);assert.equal(t.change,4);
 assert.equal(bodyTrend(rows,"water"),null);
 assert.equal(bodyTrend(rows.slice(-3),"weight").change,null);
});
