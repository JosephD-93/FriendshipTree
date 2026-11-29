import {summariseMigrationManifest} from "./migrationPreview.js";
const KEY="ft_feed_positions";
const UNDO="friendshiptree_stack_layout_undo_v1";
const isObject=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const parseKey=k=>{const m=/^(social|health|knowledge|creativity|growth):(?:(hlist):)?([^:]+)$/.exec(k);return m&&{group:m[1]+(m[2]?":hlist":""),id:m[3]};};
const valid=(k,p)=>{const key=parseKey(k);return key&&isObject(p)&&Number.isInteger(p.col)&&p.col>=0&&p.col<(key.group==="health:hlist"?6:4)&&Number.isInteger(p.row)&&p.row>=0&&p.row<=10000;};
export function extractStackLayout(manifest,folderId){
  const summary=summariseMigrationManifest(manifest,folderId);
  if(!summary.appData)throw new Error("This backup does not contain app records");
  const raw=manifest.localStorageData[KEY];
  if(typeof raw!=="string")throw new Error("This backup does not contain saved Stack positions");
  const positions=JSON.parse(raw);
  if(!isObject(positions))throw new Error("Invalid Stack positions");
  const ids=new Set(summary.nodeIds);
  for(const [k,p] of Object.entries(positions))if(!valid(k,p)||!ids.has(parseKey(k).id))throw new Error("Backup contains invalid or orphaned Stack positions");
  return {positions:Object.fromEntries(Object.entries(positions).map(([k,p])=>[k,{row:p.row,col:p.col}])),exportedAt:summary.exportedAt,sourceDevice:summary.sourceDevice,appVersion:summary.appVersion};
}
export function planStackRestore(current,source,localNodes){
  if(!isObject(current)||!isObject(source?.positions))throw new Error("Invalid layout");
  const ids=new Set(localNodes.map(n=>n.id));
  const next={...current},matched=[],skipped=[],collisions=[];
  for(const [k,p] of Object.entries(source.positions)){
    if(!valid(k,p))throw new Error("Invalid source position");
    if(!ids.has(parseKey(k).id)){skipped.push(k);continue;}
    matched.push(k);next[k]={row:p.row,col:p.col};
  }
  const touched=new Set(matched);
  // Normal Stack cells and health list anchors occupy separate grids. Reject
  // collisions involving a changed entry; do not silently displace tablet-only people.
  const occupied=new Map();
  for(const [k,p] of Object.entries(next)){
    if(!valid(k,p)||!ids.has(parseKey(k).id))continue;
    const cell=parseKey(k).group+":"+p.row+":"+p.col;
    const others=occupied.get(cell)||[];
    for(const other of others)if(touched.has(k)||touched.has(other))collisions.push([other,k]);
    others.push(k);occupied.set(cell,others);
  }
  const changed=matched.filter(k=>current[k]?.row!==next[k].row||current[k]?.col!==next[k].col).length;
  return {next,matched:matched.length,changed,skipped:skipped.length,retained:Object.keys(current).filter(k=>!touched.has(k)).length,collisions,canApply:changed>0&&collisions.length===0};
}
export function commitStackRestore(storage,current,plan){
  if(!plan.canApply)throw new Error("Layout cannot be applied");
  // Persist undo first. A quota or write error must prevent updating React state.
  storage.setItem(UNDO,JSON.stringify({previous:current,applied:plan.next}));
  storage.setItem(KEY,JSON.stringify(plan.next));
  return plan.next;
}
const same=(a,b)=>JSON.stringify(Object.entries(a).sort(([a],[b])=>a.localeCompare(b)))===JSON.stringify(Object.entries(b).sort(([a],[b])=>a.localeCompare(b)));
export function undoStackRestore(storage,current){
  const raw=storage.getItem(UNDO);
  if(!raw)throw new Error("No saved Stack transfer to undo");
  const saved=JSON.parse(raw);
  if(!isObject(saved.previous)||!isObject(saved.applied)||!same(current,saved.applied))throw new Error("Stack has changed since transfer; undo would overwrite newer changes");
  storage.setItem(KEY,JSON.stringify(saved.previous));
  storage.removeItem(UNDO);
  return saved.previous;
}
