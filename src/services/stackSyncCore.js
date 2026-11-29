// Immutable, append-only Stack position journal. Pilot: manual exchange, normal 4-column grid only.
import {planStackRestore} from "./stackLayoutRestore.js";
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const object=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
const keyPattern=/^(social|health|knowledge|creativity|growth):([^:]+)$/;
const pos=p=>object(p)&&Number.isInteger(p.row)&&p.row>=0&&p.row<=10000&&Number.isInteger(p.col)&&p.col>=0&&p.col<4;
const equal=(a,b)=>a===undefined||b===undefined?a===b:a.row===b.row&&a.col===b.col;
export function sameLayout(a,b){return Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>equal(v,b[k]));}
export function stackPositions(layout,ids){
  const allowed=new Set(ids);
  return Object.fromEntries(Object.entries(layout).filter(([k,p])=>{const m=keyPattern.exec(k);return m&&allowed.has(m[2])&&pos(p);}).map(([k,p])=>[k,{row:p.row,col:p.col}]));
}
export function makeSeed(layout,nodeIds,device){
  const ids=[...new Set(nodeIds)].sort();
  const changes=Object.entries(stackPositions(layout,ids)).map(([key,position])=>({key,position,parents:[]}));
  if(!changes.length)throw Error("Open Stack first so there are saved positions to synchronise");
  return {version:1,kind:"seed",device,nodeIds:ids,changes};
}
export function readStackJournal(files,additionalIds=[]){
  if(files.length>500)throw Error("Stack pilot journal reached its safety limit; no changes applied");
  const byId=new Map(),seeds=[];
  for(const {id,value:v} of files){
    if(typeof id!=="string"||!id||byId.has(id)||!object(v)||v.version!==1||!["seed","change"].includes(v.kind)||typeof v.device!=="string"||!v.device||!Array.isArray(v.changes)||!v.changes.length||v.changes.length>20000)throw Error("Invalid or duplicate Stack journal entry");
    byId.set(id,v);if(v.kind==="seed")seeds.push({id,value:v});
  }
  if(seeds.length!==1)throw Error(seeds.length?"Multiple Stack seeds found; no changes applied":"No initial Stack layout found");
  const seed=seeds[0],ids=seed.value.nodeIds;
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=="string"||!id||id.includes(":"))||new Set(ids).size!==ids.length)throw Error("Invalid seed node inventory");
  if(!Array.isArray(additionalIds)||additionalIds.some(id=>typeof id!=="string"||!id||id.includes(":")))throw Error("Invalid shared graph inventory");
  const allowed=new Set([...ids,...additionalIds]),byKey=new Map();
  for(const [id,v] of byId){
    const keys=new Set();
    for(const c of v.changes){
      const m=keyPattern.exec(c?.key||"");
      if(!m||!allowed.has(m[2])||!pos(c.position)||keys.has(c.key)||!Array.isArray(c.parents)||c.parents.some(p=>typeof p!=="string"||p===id)||new Set(c.parents).size!==c.parents.length||v.kind==="seed"&&c.parents.length)throw Error("Invalid Stack change");
      keys.add(c.key);
      if(!byKey.has(c.key))byKey.set(c.key,new Map());
      byKey.get(c.key).set(id,c);
    }
  }
  const positions=[],heads=[],conflicts=[];
  for(const [key,entries] of byKey){
    const consumed=new Set(),visiting=new Set(),visited=new Set();
    function visit(id){
      if(visited.has(id))return;
      if(visiting.has(id))throw Error("Cyclic Stack journal");
      const e=entries.get(id);if(!e)throw Error("Missing predecessor in Stack journal; try again");
      visiting.add(id);
      for(const parent of e.parents){consumed.add(parent);visit(parent);}
      visiting.delete(id);visited.add(id);
    }
    for(const id of entries.keys())visit(id);
    // A key present in the seed must have causal history for all later edits.
    if(entries.has(seed.id))for(const [id,c] of entries)if(id!==seed.id&&!c.parents.length)throw Error("Change lacks its seed predecessor");
    const tips=[...entries.keys()].filter(id=>!consumed.has(id)).sort();
    const first=entries.get(tips[0]).position;
    heads.push([key,tips]);
    if(tips.some(id=>!equal(first,entries.get(id).position)))conflicts.push({key,versions:tips.map(id=>({id,device:byId.get(id).device,position:entries.get(id).position}))});
    else positions.push([key,first]);
  }
  return {seedId:seed.id,nodeIds:[...allowed],positions:Object.fromEntries(positions),heads:Object.fromEntries(heads),conflicts,knownIds:[...byId.keys()].sort()};
}
export function planStackExchange({journal,baseline,current,localNodes,joining=false}){
  if(journal.conflicts.length)return {conflicts:journal.conflicts,changes:[],next:current};
  const localIds=new Set(localNodes.map(n=>n.id)),ids=journal.nodeIds.filter(id=>localIds.has(id));
  const local=stackPositions(current,ids),remote=stackPositions(journal.positions,ids);
  const base=stackPositions(baseline||{},ids),changes=[],conflicts=[];
  if(!joining)for(const [key,value] of Object.entries(local)){
    if(equal(value,base[key])||equal(value,remote[key]))continue;
    if(own(remote,key)&&!equal(remote[key],base[key])){conflicts.push({key,local:value,remote:remote[key]});continue;}
    changes.push({key,position:value,parents:journal.heads[key]||[]});
  }
  if(conflicts.length)return {conflicts,changes:[],next:current};
  const proposed={...remote,...Object.fromEntries(changes.map(c=>[c.key,c.position]))};
  const plan=planStackRestore(current,{positions:proposed},localNodes);
  if(plan.collisions.length)return {conflicts:plan.collisions.map(keys=>({keys})),changes:[],next:current};
  return {conflicts:[],changes,next:plan.next,received:plan.changed,matched:plan.matched,skipped:Object.keys(journal.positions).length-Object.keys(remote).length};
}
