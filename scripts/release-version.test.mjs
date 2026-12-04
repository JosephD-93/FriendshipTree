import test from "node:test";
import assert from "node:assert/strict";
import {planRelease,versionForSerial,applyGradleVersion} from "./release-version.mjs";
const a="a".repeat(40),b="b".repeat(40),c="c".repeat(40);
const rel=(tag,target,extra={})=>({tag_name:tag,target_commitish:target,...extra});
test("migration starts at 4.4.54, not a repeated 4.3.65",()=>{
 assert.deepEqual(planRelease([rel("android-v4.3.65-build-346",a)],b),{serial:154,version:"4.4.54",code:158,published:false});
});
test("each final commit gets next version; reruns keep previous version",()=>{
 const inventory=[rel("android-v4.4.54-build-348",a)];
 assert.equal(planRelease(inventory,b).version,"4.4.55");
 assert.equal(planRelease(inventory,a).published,true);
 assert.equal(planRelease(inventory,a).version,"4.4.54");
 assert.equal(planRelease([...inventory,rel("android-v4.4.55-build-350",b,{draft:true})],c).version,"4.4.55");
});
test("rollover at 100, matching Android manifest, and duplicate detection",()=>{
 assert.equal(versionForSerial(200).version,"4.5.0");
 assert.equal(applyGradleVersion('    versionCode 69\n    versionName "4.3.65"\n',versionForSerial(154)),'    versionCode 158\n    versionName "4.4.54"\n');
 assert.throws(()=>planRelease([rel("android-v4.4.54-build-1",a),rel("android-v4.4.54-build-2",b)],c));
});
