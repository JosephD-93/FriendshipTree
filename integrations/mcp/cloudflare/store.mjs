import {parseMixedImport} from "../../../src/design/mixedImportModel.js";
export async function digestHex(text){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,"0")).join("");}
export async function validInboxKey(token,hash){
 if(typeof token!=="string"||!token||token.length>256||!/^[a-f0-9]{64}$/.test(hash||""))return false;
 const actual=await digestHex(token);let diff=0;for(let i=0;i<64;i++)diff|=actual.charCodeAt(i)^hash.charCodeAt(i);return diff===0;
}
export function createD1Inbox(db,{now=Date.now,ttlMs=7*86400000,maxPending=100}={}){
 const purge=()=>db.prepare("DELETE FROM inbox WHERE expires<=?").bind(now()).run();
 return {
 async enqueue(raw){
 const rows=parseMixedImport(raw),payload=JSON.stringify({format:"friendshiptree-import",version:2,records:rows});
 const digest=await digestHex(JSON.stringify([...rows].sort((a,b)=>a.id.localeCompare(b.id)))),id=crypto.randomUUID(),created=now();
 const [, ,found]=await db.batch([
 db.prepare("DELETE FROM inbox WHERE expires<=?").bind(created),
 db.prepare("INSERT INTO inbox(id,digest,payload,created,expires,count) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM inbox)<? ON CONFLICT(digest) DO NOTHING").bind(id,digest,payload,created,created+ttlMs,rows.length,maxPending),
 db.prepare("SELECT id FROM inbox WHERE digest=?").bind(digest)
 ]);
 const receipt=found.results[0];if(!receipt)throw Error("Inbox capacity reached.");
 return {id:receipt.id,duplicate:receipt.id!==id,count:rows.length};
 },
 async list(){const {results}=await db.prepare("SELECT id,created,expires,count FROM inbox WHERE payload IS NOT NULL AND expires>? ORDER BY created DESC").bind(now()).all();return results;},
 async get(id){return (await db.prepare("SELECT payload FROM inbox WHERE id=? AND expires>? AND payload IS NOT NULL").bind(id,now()).first())?.payload??null;},
 async archive(id){const result=await db.prepare("UPDATE inbox SET payload=NULL WHERE id=? AND expires>? AND payload IS NOT NULL").bind(id,now()).run();return result.meta.changes>0;},
 purge
 };
}
