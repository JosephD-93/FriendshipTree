import test from "node:test";
import assert from "node:assert/strict";
import {googleHealthQuery,readGoogleHealthRange,sleepEndDay,mergeGoogleHistory,googleBaseline} from "./googleHealth.js";
const day="2026-12-09",next="2026-12-10";
const sleep={interval:{startTime:"2026-12-08T22:00:00Z",endTime:"2026-12-09T06:00:00Z",endUtcOffset:"0s"},metadata:{mainSleep:true},summary:{minutesAsleep:"420",minutesAwake:"60",stagesSummary:[{type:"DEEP",minutes:"90"},{type:"AWAKE",count:"3"}]}};
test("sleep uses end date including recorded timezone",()=>{
 assert.equal(sleepEndDay({interval:{endTime:"2026-12-08T23:30:00Z",endUtcOffset:"3600s"}}),day);
 assert.match(googleHealthQuery("sleep",day,next).params.filter,/civil_end_time/);
});
test("historical reads paginate, keep missing values distinct, and record partial failure",async()=>{
 const http={get:async({url,params})=>url.includes("/sleep/")?{status:200,data:params.pageToken?{dataPoints:[]}:{dataPoints:[{sleep}],nextPageToken:"next"}}:url.includes("daily-heart-rate-variability")?{status:200,data:{dataPoints:[{dailyHeartRateVariability:{date:{year:2026,month:12,day:9},averageHeartRateVariabilityMilliseconds:42,nonRemHeartRateBeatsPerMinute:"56",deepSleepRootMeanSquareOfSuccessiveDifferencesMilliseconds:51}}]}}:url.includes("daily-respiratory-rate")?{status:403,data:{}}:{status:200,data:{}}};
 const result=await readGoogleHealthRange(http,"token",day,next);
 assert.equal(result.days[day].sleep.minutes,420);
 assert.equal(result.days[day].sleep.awakeningSegments,3);
 assert.equal(result.days[day].nonRemHeartRate,56);
 assert.equal(result.days[day].deepSleepHrv,51);
 assert.equal(result.days[day]["daily-oxygen-saturation"],null);
 assert.equal(result.failed["daily-respiratory-rate"],403);
 assert.equal(mergeGoogleHistory({[day]:{"daily-respiratory-rate":13}},result.days)[day]["daily-respiratory-rate"],13);
 assert.equal(googleBaseline(result.days,next,"sleep").median,420);
});
test("401 triggers retry even when other requests succeed",async()=>{
 await assert.rejects(readGoogleHealthRange({get:async({url})=>url.includes("/sleep/")?{status:401}:{status:200,data:{}}},"token",day,next),e=>e.status===401);
});

test("missing provider values preserve measured history without treating zero as missing",()=>{
 const day="2026-12-11",old={[day]:{"daily-resting-heart-rate":62,"daily-oxygen-saturation":0,sleep:{minutes:420}}};
 assert.deepEqual(mergeGoogleHistory(old,{[day]:{"daily-resting-heart-rate":null,"daily-oxygen-saturation":null,sleep:null}}),old);
 assert.equal(mergeGoogleHistory(old,{[day]:{"daily-resting-heart-rate":61}})[day]["daily-resting-heart-rate"],61);
});
