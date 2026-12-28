import {WebStandardStreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {createRemoteJWKSet,jwtVerify} from "jose";
import {makeMcp} from "../tools.mjs";
import {lookupFlight,validateFlightQuery} from "./flightLookup.mjs";
import {createD1Inbox,validInboxKey} from "./store.mjs";
const scope="imports:submit";
const bearer=req=>/^Bearer ([^\s]+)$/i.exec(req.headers.get("Authorization")||"")?.[1]||"";
const json=(status,data,headers={})=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers}});
const https=value=>{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash)throw Error("Invalid HTTPS configuration");return u;};
const configs=new Map();
function configuration(env){
 const base=https(env.PUBLIC_BASE_URL),issuer=https(env.OAUTH_ISSUER),jwks=https(env.OAUTH_JWKS_URL);
 if(base.pathname!=="/"||!env.OAUTH_OWNER_SUB||!/^[a-f0-9]{64}$/.test(env.INBOX_KEY_SHA256||"")||!env.INBOX)throw Error("Incomplete configuration");
 const origins=new Set((env.APP_ORIGINS||"").split(",").map(s=>s.trim()).filter(Boolean));
 if(!origins.size||origins.has("*")||origins.has("null"))throw Error("Explicit app origins required");
 for(const o of origins)if(new URL(o).origin!==o)throw Error("Origin must be exact");
 const resource=new URL("/mcp",base).href,metadata=new URL("/.well-known/oauth-protected-resource/mcp",base).href;
 if(!configs.has(jwks.href)){configs.clear();configs.set(jwks.href,createRemoteJWKSet(jwks));}
 return {base,issuer:env.OAUTH_ISSUER,origins,resource,metadata,jwks:configs.get(jwks.href)};
}
async function authenticated(req,env,c){
 const token=bearer(req);if(!token||token.length>16000)return false;
 try{const {payload}=await jwtVerify(token,c.jwks,{issuer:c.issuer,audience:c.resource,algorithms:["RS256","ES256"],requiredClaims:["exp","sub","iat"],clockTolerance:5});
 return payload.sub===env.OAUTH_OWNER_SUB&&typeof payload.scope==="string"&&payload.scope.split(/\s+/).includes(scope);}catch{return false;}
}
async function limitedBody(req){
 const reader=req.body?.getReader();if(!reader)throw Error("Empty request");
 const chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>300000){await reader.cancel();throw Error("Request too large");}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return JSON.parse(new TextDecoder().decode(bytes));
}
export default {
 async fetch(req,env,ctx){
 let headers={};
 try{
 const c=configuration(env),url=new URL(req.url),path=url.pathname,origin=req.headers.get("Origin");
 if(url.origin!==c.base.origin)return json(403,{error:"Host not allowed"});
 const inbox=createD1Inbox(env.INBOX);
 if(path.startsWith("/inbox")){
 if(origin&&!c.origins.has(origin))return json(403,{error:"Origin not allowed"});
 if(origin)headers={"Access-Control-Allow-Origin":origin,"Vary":"Origin"};
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Max-Age":"300"}});
 if(!await validInboxKey(bearer(req),env.INBOX_KEY_SHA256))return json(401,{error:"Inbox access denied"},headers);
 if(path==="/inbox/flight-provider"&&req.method==="GET")return json(200,{provider:"FlightAware",configured:!!env.FLIGHTAWARE_API_KEY},headers);
 if(path==="/inbox/flight-lookup"&&req.method==="POST"){
 if(!env.FLIGHTAWARE_API_KEY)return json(503,{error:"Flight provider not configured"},headers);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("Content-Type")||""))return json(415,{error:"JSON required"},headers);
 const q=await limitedBody(req);if(!q||Object.keys(q).sort().join(",")!=="arrival,departure,destination,number,origin")return json(400,{error:"Invalid flight query"},headers);
 try{validateFlightQuery(q);}catch(e){return json(400,{error:e.message},headers);}
 try{return json(200,await lookupFlight(q,env.FLIGHTAWARE_API_KEY),headers);}catch{return json(502,{error:"Flight provider unavailable"},headers);}
 }
 if(path==="/inbox"&&req.method==="GET")return json(200,{items:await inbox.list()},headers);
 const m=/^\/inbox\/([a-f0-9-]{36})(\/archive)?$/.exec(path);
 if(m&&req.method==="GET"&&!m[2]){const payload=await inbox.get(m[1]);return payload?json(200,{payload},headers):json(404,{error:"Import unavailable"},headers);}
 if(m&&req.method==="POST"&&m[2])return json(200,{archived:await inbox.archive(m[1])},headers);
 return json(404,{error:"Not found"},headers);
 }
 if(origin&&origin!==c.base.origin)return json(403,{error:"Origin not allowed"});
 if(req.method==="GET"&&["/.well-known/oauth-protected-resource/mcp","/.well-known/oauth-protected-resource"].includes(path))return json(200,{resource:c.resource,authorization_servers:[c.issuer],scopes_supported:[scope],bearer_methods_supported:["header"]});
 if(path==="/health"&&req.method==="GET")return json(200,{ok:true});
 // Optional server-to-server submission; never grants inbox or OAuth access.
 if(path==="/site-import"){
 const hash=env.SITE_SUBMIT_KEY_SHA256||"";
 if(!/^[a-f0-9]{64}$/.test(hash)||hash===env.INBOX_KEY_SHA256)return json(404,{error:"Not found"});
 if(req.method!=="POST")return json(405,{error:"Method not allowed"},{"Allow":"POST"});
 if(origin)return json(403,{error:"Browser origin not allowed"});
 const token=bearer(req);
 if(!/^[a-f0-9]{64}$/.test(token)||!await validInboxKey(token,hash))return json(401,{error:"Submission access denied"});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get("Content-Type")||""))return json(415,{error:"JSON required"});
 const parsed=await limitedBody(req);
 if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||Object.keys(parsed).length!==1||!Array.isArray(parsed.records))return json(400,{error:"Expected records array"});
 const result=await inbox.enqueue(JSON.stringify({format:"friendshiptree-import",version:2,records:parsed.records}));
 return json(result.duplicate?200:201,{...result,status:"queued for review; not imported"});
 }
 if(path!=="/mcp")return json(404,{error:"Not found"});
 if(req.method!=="POST")return json(405,{jsonrpc:"2.0",id:null,error:{code:-32000,message:"Method not allowed"}},{"Allow":"POST"});
 const parsed=await limitedBody(req);
 const publicDiscovery=!Array.isArray(parsed)&&["initialize","tools/list","notifications/initialized","ping"].includes(parsed?.method);
 const authorized=publicDiscovery?false:await authenticated(req,env,c);
 if(!publicDiscovery&&!authorized)return json(401,{error:"invalid_token"},{"WWW-Authenticate":'Bearer resource_metadata="'+c.metadata+'", scope="'+scope+'"'});
 const server=makeMcp(inbox,authorized),transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
 await server.connect(transport);
 const response=await transport.handleRequest(req,{parsedBody:parsed});
 const outHeaders=new Headers(response.headers);outHeaders.set("Cache-Control","no-store");outHeaders.set("X-Content-Type-Options","nosniff");
 return new Response(response.body,{status:response.status,headers:outHeaders});
 }catch{return json(400,{error:"Invalid request or unavailable configuration"},headers);}
 },
 async scheduled(event,env,ctx){ctx.waitUntil(createD1Inbox(env.INBOX).purge());}
};
