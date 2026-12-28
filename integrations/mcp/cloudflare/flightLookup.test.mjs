import test from "node:test";
import assert from "node:assert/strict";
import {validateFlightQuery,selectFlightResult,lookupFlight} from "./flightLookup.mjs";
const now=Date.parse("2026-12-28T00:00:00Z"),query={number:"CZ304",origin:"LHR",destination:"CAN",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00"};
const f={ident:"CSN304",ident_iata:"CZ304",origin:{code_iata:"LHR"},destination:{code_iata:"CAN"},scheduled_out:"2026-12-26T22:00:00Z",scheduled_in:"2026-12-27T09:45:00Z",actual_out:"2026-12-26T22:35:00Z",actual_in:"2026-12-27T10:00:00Z"};
test("Recent provider search is constrained to single page and matching ticket flight",async()=>{
 const result=await lookupFlight(query,"fake-test-key",async(url,opts)=>{
 assert.equal(url.hostname,"aeroapi.flightaware.com");assert.equal(url.pathname,"/aeroapi/flights/CZ304");assert.equal(url.searchParams.get("max_pages"),"1");assert.equal(opts.redirect,"error");assert.equal(opts.headers["x-apikey"],"fake-test-key");
 return {ok:true,json:async()=>({flights:[f]})};
 },now);
 assert.equal(result.matched,true);assert.equal(result.actualDeparture,"2026-12-26T22:35:00.000Z");assert.equal(result.actualArrival,"2026-12-27T10:00:00.000Z");
 assert.throws(()=>validateFlightQuery({...query,number:"../secret"},now));
 assert.throws(()=>validateFlightQuery(query,now+10*86400000),/Recent flights/);
});
test("Missing, future, estimated and runway timestamps never become actual gate observations",()=>{
 const out=selectFlightResult({flights:[{...f,actual_out:null,actual_in:"2026-12-29T00:00:00Z",actual_off:f.actual_out,estimated_out:f.actual_out}]},query,now);
 assert.equal(out.matched,true);assert.equal(out.actualDeparture,null);assert.equal(out.actualArrival,null);
 assert.equal(selectFlightResult({flights:[f,f]},query,now).matched,false);
 assert.equal(selectFlightResult({flights:[{...f,diverted:true}]},query,now).matched,false);
 assert.equal(selectFlightResult({flights:[{...f,destination:{code_iata:"PEK"}}]},query,now).matched,false);
 assert.equal(selectFlightResult({flights:[{...f,cancelled:true}]},query,now).actualDeparture,null);
});
