// Recent flight status only. Never query historical premium endpoints or follow pagination.
const H=3600000,D=24*H;
const code=x=>typeof x==="string"&&/^[A-Z]{3,4}$/.test(x);
const ident=x=>typeof x==="string"&&/^[A-Z0-9]{2,3}[0-9]{1,5}[A-Z]?$/.test(x);
const ms=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(x)?Date.parse(x):NaN;
export function validateFlightQuery(q,now=Date.now()){
 const departure=ms(q.departure),arrival=ms(q.arrival);
 if(!ident(q.number)||!code(q.origin)||!code(q.destination)||!Number.isFinite(departure)||!Number.isFinite(arrival)||arrival<=departure||arrival-departure>48*H)throw Error("Invalid flight lookup");
 // Stay inside the recent endpoint window, avoiding the paid historical endpoint.
 if(departure<now-9*D||departure>now+47*H)throw Error("Recent flights only (last 9 days or next 2 days).");
 return {...q,start:Math.max(departure-3*H,now-9.9*D),end:Math.min(departure+3*H,now+48*H)};
}
const airport=(obj,want)=>[obj?.code,obj?.code_iata,obj?.code_icao,obj?.code_lid].includes(want);
export function selectFlightResult(doc,q,now=Date.now()){
 if(!Array.isArray(doc?.flights))throw Error("Unexpected flight data");
 const rows=doc.flights.filter(f=>!f.diverted&&!f.blocked&&[f.ident,f.ident_iata,f.ident_icao,...(Array.isArray(f.codeshares)?f.codeshares:[]),...(Array.isArray(f.codeshares_iata)?f.codeshares_iata:[])].includes(q.number)&&airport(f.origin,q.origin)&&airport(f.destination,q.destination)&&Math.abs(ms(f.scheduled_out)-ms(q.departure))<=3*H&&Math.abs(ms(f.scheduled_in)-ms(q.arrival))<=3*H);
 if(rows.length!==1)return {source:"FlightAware AeroAPI",matched:false,reason:rows.length?"Multiple matching flights; confirm manually.":"No unambiguous matching flight with scheduled gate times."};
 const f=rows[0],actual=v=>Number.isFinite(ms(v))&&ms(v)<=now?new Date(ms(v)).toISOString():null;
 // Only gate times compared to ticket schedule; never substitute runway or estimated times.
 return {source:"FlightAware AeroAPI",matched:true,cancelled:f.cancelled===true,actualDeparture:f.cancelled?null:actual(f.actual_out),actualArrival:f.cancelled?null:actual(f.actual_in),scheduledDeparture:new Date(ms(f.scheduled_out)).toISOString(),scheduledArrival:new Date(ms(f.scheduled_in)).toISOString()};
}
export async function lookupFlight(query,key,fetcher=fetch,now=Date.now()){
 const q=validateFlightQuery(query,now);
 const u=new URL("https://aeroapi.flightaware.com/aeroapi/flights/"+q.number);
 u.search=new URLSearchParams({start:new Date(q.start).toISOString(),end:new Date(q.end).toISOString(),max_pages:"1"}).toString();
 const res=await fetcher(u,{headers:{"x-apikey":key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error("Flight provider unavailable.");
 return selectFlightResult(await res.json(),q,now);
}
