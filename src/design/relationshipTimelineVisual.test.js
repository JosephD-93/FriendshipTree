import test from "node:test";
import assert from "node:assert/strict";
import {contactMarkerWidth,contactMarkerLabel} from "./relationshipTimelineVisual.js";
test("markers are clamped to the observation window",()=>{
 assert.equal(contactMarkerWidth(15,30),50);
 assert.equal(contactMarkerWidth(40,30),100);
 assert.equal(contactMarkerWidth(-1,30),0);
 assert.equal(contactMarkerWidth(null,30),null);
});
test("unknown imported history remains unknown",()=>{
 assert.equal(contactMarkerLabel(null),"No imported history");
 assert.equal(contactMarkerLabel(1),"1 observed day out of 30");
});
