import {DatabaseSync} from "node:sqlite";
import {createHash,randomUUID,timingSafeEqual} from "node:crypto";
import {parseMixedImport} from "../../src/design/mixedImportModel.js";
const hash=s=>createHash("sha256").update(s).digest("hex");
export function validInboxKey(token,expectedHash){
 return typeof token==="string"&&token.length<=256&&/^[a-f0-9]{64}$/.test(expectedHash||"")&&timingSafeEqual(Buffer.from(hash(token),"hex"),Buffer.from(expectedHash,"hex"));
}
export function createInbox(path,{now=Date.now,ttlMs=7*86400000,maxPending=100}={}){
 const db=new DatabaseSync(path);db.exec("PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS inbox (id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, payload TEXT, created INTEGER NOT NULL, expires INTEGER NOT NULL)");
 const purge=()=>db.prepare("DELETE FROM inbox WHERE expires<=?").run(now());
 const enqueue=raw=>{
  // Validate the exact existing app schema and discard unknown fields before storage.
  const rows=parseMixedImport(raw),payload=JSON.stringify({format:"friendshiptree-import",version:2,records:rows});
  const digest=hash(JSON.stringify([...rows].sort((a,b)=>a.id.localeCompare(b.id))));
  db.exec("BEGIN IMMEDIATE");try{
   purge();const old=db.prepare("SELECT id FROM inbox WHERE digest=?").get(digest);
   if(old){db.exec("COMMIT");return {id:old.id,duplicate:true,count:rows.length};}
   if(db.prepare("SELECT COUNT(*) AS n FROM inbox").get().n>=maxPending)throw Error("Inbox capacity reached. Review pending imports or wait for receipts to expire.");
   const id=randomUUID(),created=now();db.prepare("INSERT INTO inbox VALUES (?,?,?,?,?)").run(id,digest,payload,created,created+ttlMs);
   db.exec("COMMIT");return {id,duplicate:false,count:rows.length};
  }catch(e){db.exec("ROLLBACK");throw e;}
 };
 const list=()=>{purge();return db.prepare("SELECT id,created,expires,payload FROM inbox WHERE payload IS NOT NULL ORDER BY created DESC").all().map(r=>({id:r.id,created:r.created,expires:r.expires,count:JSON.parse(r.payload).records.length}));};
 const get=id=>{purge();return db.prepare("SELECT payload FROM inbox WHERE id=? AND payload IS NOT NULL").get(id)?.payload??null;};
 // Archive erases the payload, retains a short-lived digest so retries cannot resurrect it.
 const archive=id=>{purge();return !!db.prepare("UPDATE inbox SET payload=NULL WHERE id=? AND payload IS NOT NULL").run(id).changes;};
 return {enqueue,list,get,archive,purge,close:()=>db.close()};
}
