import {createServer} from "node:http";
import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {createRemoteJWKSet,jwtVerify} from "jose";
import {z} from "zod";
import {createInbox,validInboxKey} from "./inbox.mjs";
const required=k=>{const v=process.env[k];if(!v)throw Error("Missing "+k);return v;};
const https=(v,k)=>{const u=new URL(v);if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash)throw Error(k+" must be HTTPS");return u;};
const base=https(required("PUBLIC_BASE_URL"),"PUBLIC_BASE_URL");
if(base.pathname!=="/")throw Error("PUBLIC_BASE_URL must be an origin");
const resource=new URL("/mcp",base).href,issuer=required("OAUTH_ISSUER"),jwks=createRemoteJWKSet(https(required("OAUTH_JWKS_URL"),"OAUTH_JWKS_URL"));
https(issuer,"OAUTH_ISSUER");
const owner=required("OAUTH_OWNER_SUB"),inboxHash=required("INBOX_KEY_SHA256"),scope="imports:submit";
if(!/^[a-f0-9]{64}$/.test(inboxHash))throw Error("Invalid inbox key hash");
const origins=new Set(required("APP_ORIGINS").split(",").map(s=>s.trim()).filter(Boolean));
if(origins.has("*")||origins.has("null"))throw Error("Explicit app origins required");
const inbox=createInbox(required("INBOX_DB_PATH"));
const timer=setInterval(()=>{try{inbox.purge()}catch{}},60000);timer.unref();
const metadata=new URL("/.well-known/oauth-protected-resource/mcp",base).href;
const bearer=req=>/^Bearer ([^\s]+)$/i.exec(req.headers.authorization||"")?.[1]||"";
const json=(res,status,data)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data));};
const auth=async req=>{
 const token=bearer(req);if(!token)return false;
 try{const {payload}=await jwtVerify(token,jwks,{issuer,audience:resource,algorithms:["RS256","ES256"],requiredClaims:["exp","sub","iat"],clockTolerance:5});
 return payload.sub===owner&&typeof payload.scope==="string"&&payload.scope.split(/\s+/).includes(scope);}catch{return false;}
};
async function body(req){
 let n=0;const chunks=[];for await(const chunk of req){n+=chunk.length;if(n>300000)throw Error("Request too large");chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
const protectedMetadata={resource,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:["header"]};
const schema=z.object({type:z.enum(["flight","timezone","hotel","train","activity","task"]),number:z.string().optional(),origin:z.string().optional(),destination:z.string().optional(),departure:z.string().optional(),arrival:z.string().optional(),departureZone:z.string().optional(),arrivalZone:z.string().optional(),actualDeparture:z.string().optional(),actualArrival:z.string().optional(),terminal:z.string().optional(),seat:z.string().optional(),title:z.string().optional(),start:z.string().optional(),end:z.string().optional(),zone:z.string().optional(),startZone:z.string().optional(),endZone:z.string().optional(),location:z.string().optional(),at:z.string().optional(),text:z.string().optional(),day:z.string().optional(),deadline:z.string().optional(),time:z.string().optional(),durationMinutes:z.number().int().optional(),notes:z.string().optional()}).strict();
function makeMcp(authorized){
 const server=new McpServer({name:"FriendshipTree",version:"0.1.0"});
 server.registerTool("submit_import",{title:"Send to FriendshipTree import inbox",description:"Queue only user-requested records for review, never directly change calendar or tasks. Supported types: flight (number, origin, destination, departure, arrival, departureZone, arrivalZone), timezone (at, zone), hotel/activity (title, start, end, zone), train (title, origin, destination, start, end, startZone, endZone), task (text, day, optional deadline, time, durationMinutes). Use ISO local timestamps with explicit UTC offsets and IANA zone names, do not invent missing facts or send secrets. Dates YYYY-MM-DD. Returns a receipt, not confirmation that data was imported.",inputSchema:{records:z.array(schema).min(1).max(200)},annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false},_meta:{securitySchemes:[{type:"oauth2",scopes:[scope]}]}},async({records})=>{
 if(!authorized)return {isError:true,content:[{type:"text",text:"Authorization required."}]};
 try{const result=inbox.enqueue(JSON.stringify({format:"friendshiptree-import",version:2,records}));return {content:[{type:"text",text:JSON.stringify({...result,status:"queued for review; not imported"})}]};}
 catch{return {isError:true,content:[{type:"text",text:"Import rejected. Check supported fields, required dates and times, duplicate records, and inbox capacity."}]};}
 });
 return server;
}
const server=createServer(async(req,res)=>{
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 try{
 const url=new URL(req.url,"http://localhost"),path=url.pathname,origin=req.headers.origin;
 if(path.startsWith("/inbox")){
 if(origin&&!origins.has(origin))return json(res,403,{error:"Origin not allowed"});
 if(origin){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");}
 if(req.method==="OPTIONS"){res.writeHead(204,{"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Max-Age":"300"});return res.end();}
 if(!validInboxKey(bearer(req),inboxHash))return json(res,401,{error:"Inbox access denied"});
 if(path==="/inbox"&&req.method==="GET")return json(res,200,{items:inbox.list()});
 const match=/^\/inbox\/([a-f0-9-]{36})(\/archive)?$/.exec(path);
 if(match&&req.method==="GET"&&!match[2]){const payload=inbox.get(match[1]);return payload?json(res,200,{payload}):json(res,404,{error:"Import unavailable"});}
 if(match&&req.method==="POST"&&match[2])return json(res,200,{archived:inbox.archive(match[1])});
 return json(res,404,{error:"Not found"});
 }
 if(origin&&origin!==base.origin)return json(res,403,{error:"Origin not allowed"});
 if(req.method==="GET"&&["/.well-known/oauth-protected-resource/mcp","/.well-known/oauth-protected-resource"].includes(path))return json(res,200,protectedMetadata);
 if(path==="/health"&&req.method==="GET")return json(res,200,{ok:true});
 if(path!=="/mcp")return json(res,404,{error:"Not found"});
 if(req.method!=="POST"){res.setHeader("Allow","POST");return json(res,405,{jsonrpc:"2.0",id:null,error:{code:-32000,message:"Method not allowed"}});}
 const parsed=await body(req);
 // Discovery is public; all tool calls and unknown operations require authorization.
 const publicDiscovery=!Array.isArray(parsed)&&["initialize","tools/list","notifications/initialized","ping"].includes(parsed?.method);
 const authorized=publicDiscovery?false:await auth(req);
 if(!publicDiscovery&&!authorized){res.setHeader("WWW-Authenticate",'Bearer resource_metadata="'+metadata+'", scope="'+scope+'"');return json(res,401,{error:"invalid_token"});}
 const mcp=makeMcp(authorized),transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
 res.on("close",()=>{void transport.close();void mcp.close();});
 await mcp.connect(transport);await transport.handleRequest(req,res,parsed);
 }catch{if(!res.headersSent)json(res,400,{error:"Invalid request"});else res.end();}
});
server.requestTimeout=15000;server.headersTimeout=10000;server.maxHeadersCount=50;
server.listen(Number(process.env.PORT||8080),"0.0.0.0");
