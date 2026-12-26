import React,{useState} from "react";
import {Inbox,RefreshCw,Trash2} from "lucide-react";
import {parseMixedImport} from "./mixedImportModel.js";
// Deliberately memory-only: no credentials in planner backups, localStorage or sync.
let session={url:"",key:""};
function origin(value){
 const u=new URL(value.trim());if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.pathname!=="/")throw Error("Enter the HTTPS server origin, without /mcp or other paths.");return u.origin;
}
async function request(url,key,path,method="GET"){
 if(!key||key.length>256)throw Error("Enter your private inbox access key.");
 const res=await fetch(origin(url)+path,{method,headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error("Inbox request failed ("+res.status+"). Check the server and access key.");
 return res.json();
}
export default function AIImportInbox({palette:p,onLoad}){
 const [url,setUrl]=useState(session.url),[key,setKey]=useState(session.key),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[open,setOpen]=useState(false);
 const clear=()=>{session={url:"",key:""};setUrl("");setKey("");setItems([]);setError("");};
 const run=async work=>{if(busy)return;setBusy(true);setError("");try{await work()}catch(e){setError(e.message)}finally{setBusy(false)}};
 const refresh=()=>run(async()=>{const result=await request(url,key,"/inbox");if(!Array.isArray(result.items))throw Error("Invalid inbox response.");session={url:origin(url),key};setItems(result.items.filter(i=>typeof i.id==="string"&&/^[a-f0-9-]{36}$/.test(i.id)&&Number.isFinite(i.created)&&Number.isInteger(i.count)));});
 const load=id=>run(async()=>{const result=await request(url,key,"/inbox/"+id);parseMixedImport(result.payload);onLoad(result.payload);});
 const archive=id=>run(async()=>{if(!window.confirm("Remove this pending message from the server? This does not import or delete any saved app records."))return;await request(url,key,"/inbox/"+id+"/archive","POST");setItems(v=>v.filter(i=>i.id!==id));});
 return <section style={{border:"1px solid "+p.grid,borderRadius:10,padding:10,display:"grid",gap:8}}><button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} style={{display:"flex",alignItems:"center",gap:8}}><Inbox size={20}/> AI import inbox {items.length?("("+items.length+")"):""}</button>{open&&<><small>Connect your own hosted FriendshipTree bridge. Incoming records are never saved automatically. Review them using the normal importer below. Access key is kept only until the app reloads.</small><label>Server origin<input type="url" autoComplete="off" value={url} disabled={busy} onChange={e=>{setUrl(e.target.value);setItems([])}} placeholder="https://your-server.example" style={{width:"100%"}}/></label><label>Private inbox access key<input type="password" autoComplete="off" value={key} disabled={busy} onChange={e=>{setKey(e.target.value);setItems([])}} style={{width:"100%"}}/></label><div style={{display:"flex",gap:6}}><button type="button" disabled={busy||!url||!key} onClick={refresh}><RefreshCw size={16}/> Refresh inbox</button><button type="button" disabled={busy} onClick={clear}>Disconnect</button></div>{items.map(i=><div key={i.id} style={{border:"1px solid "+p.grid,borderRadius:8,padding:8,display:"grid",gap:6}}><strong>{i.count} pending record{i.count===1?"":"s"}</strong><small>{new Date(i.created).toLocaleString()}</small><div style={{display:"flex",gap:6}}><button type="button" disabled={busy} onClick={()=>load(i.id)}>Review import</button><button type="button" disabled={busy} onClick={()=>archive(i.id)} aria-label="Archive pending import"><Trash2 size={16}/></button></div></div>)}{error&&<small role="alert">{error}</small>}{busy&&<small role="status">Contacting inbox…</small>}</>}</section>;
}
