import {stackPositions} from "./stackSyncCore.js";
const allowed=["id","type","label","x","y","pinned","hidden","primaryGroup","birthday","contactName","phone","email","notes","tags","personalColor","address","homeLocation","socialHandles","interactionScore","interactionLog","dailyMessages","partnerFlower","miniFlower","showMainFlower","showBorderFlowers","groupMiniFlowerMode","groupFlowerActive","vineBlobColor","vineBlobOpacity","excludeFromBorder","isFamily","prevScore"];
const anchors=new Set(["me","flower_social","flower_health","flower_knowledge","flower_creativity","flower_growth"]);
const eligible=n=>n?.type==="friend"||n?.type==="hub";
const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(id);
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
function cleanValue(v){if(typeof v==="string"&&/^data:image\//i.test(v))return null;if(Array.isArray(v))return v.map(cleanValue);if(object(v))return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,cleanValue(x)]));return v;}
export function cleanPerson(n){
  if(!eligible(n)||!validId(n.id)||anchors.has(n.id)||typeof n.label!=="string")throw Error("Invalid person or group");
  const result=Object.fromEntries(allowed.filter(k=>Object.hasOwn(n,k)).map(k=>[k,cleanValue(n[k])]));
  if(!Number.isFinite(result.x))result.x=0;if(!Number.isFinite(result.y))result.y=0;
  return result;
}
export function linkKey(l){if(!validId(l?.source)||!validId(l?.target)||l.source===l.target)return null;return [l.source,l.target].sort().join(":");}
const canonical=v=>v===null||typeof v!=="object"?JSON.stringify(v):Array.isArray(v)?"["+v.map(canonical).join(",")+"]":"{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";
export function graphSnapshot(nodes,links){return {nodes:nodes.filter(eligible).map(cleanPerson),links:links.filter(l=>linkKey(l)).map(l=>({source:l.source,target:l.target}))};}
export function readGraphPackets(packets,seedId){
  const nodes=new Map(),links=new Map(),ambiguous=new Set();
  if(packets.length>500)throw Error("Graph exchange reached its pilot limit");
  for(const p of packets){
    if(p?.version!==1||p.kind!=="graph-add"||p.seedId!==seedId||!Array.isArray(p.nodes)||!Array.isArray(p.links)||p.nodes.length>10000||p.links.length>40000)throw Error("Invalid graph change packet");
    for(const raw of p.nodes){
      const n=cleanPerson(raw),previous=nodes.get(n.id);
      if(previous&&canonical(previous)!==canonical(n))ambiguous.add(n.id);
      if(!previous)nodes.set(n.id,n);
    }
    for(const l of p.links){const key=linkKey(l);if(!key)throw Error("Invalid connection");links.set(key,{source:l.source,target:l.target});}
  }
  return {nodes,links,ambiguous};
}
export function planGraphAdd({nodes,links,archived=[],positions={},remote,stack,seen={nodes:[],links:[]}}){
  const localIds=new Set(nodes.map(n=>n.id)),seenNodes=new Set(seen.nodes),seenLinks=new Set(seen.links),localKeys=new Set(links.map(linkKey)),archivedKeys=new Set(archived.map(linkKey));
  const local=graphSnapshot(nodes,links);
  const uploadNodes=local.nodes.filter(n=>!remote.nodes.has(n.id)&&!seenNodes.has(n.id));
  const shareIds=new Set([...anchors,...local.nodes.map(n=>n.id)]);
  const uploadLinks=local.links.filter(l=>shareIds.has(l.source)&&shareIds.has(l.target)&&!remote.links.has(linkKey(l))&&!seenLinks.has(linkKey(l))&&!archivedKeys.has(linkKey(l)));
  const addNodes=[...remote.nodes.values()].filter(n=>!localIds.has(n.id)&&!seenNodes.has(n.id)&&!remote.ambiguous.has(n.id));
  const nextIds=new Set([...localIds,...addNodes.map(n=>n.id)]);
  const allowedIds=new Set([...anchors,...local.nodes.map(n=>n.id),...addNodes.map(n=>n.id)]);
  const addLinks=[...remote.links.entries()].filter(([k,l])=>!localKeys.has(k)&&!seenLinks.has(k)&&!archivedKeys.has(k)&&nextIds.has(l.source)&&nextIds.has(l.target)&&allowedIds.has(l.source)&&allowedIds.has(l.target)).map(([,l])=>l);
  const nextPositions={...positions},occupied=new Set();
  const cell=(k,p)=>k.split(":")[0]+":"+p.row+":"+p.col;
  for(const [k,p] of Object.entries(stackPositions(positions,[...localIds])))occupied.add(cell(k,p));
  let skippedPositions=0,addedPositions=0;
  for(const [k,p] of Object.entries(stackPositions(stack?.positions||{},addNodes.map(n=>n.id)))){
    if(occupied.has(cell(k,p))){skippedPositions++;continue;}
    nextPositions[k]=p;occupied.add(cell(k,p));addedPositions++;
  }
  const nextSeen={nodes:[...new Set([...seenNodes,...local.nodes.map(n=>n.id),...addNodes.map(n=>n.id)])],links:[...new Set([...seenLinks,...localKeys].filter(Boolean).concat(addLinks.map(linkKey),[...archivedKeys].filter(Boolean)))]};
  return {uploadNodes,uploadLinks,addNodes,addLinks,nextNodes:[...nodes,...addNodes],nextLinks:[...links,...addLinks],nextPositions,nextSeen,skippedPositions,addedPositions,ambiguous:remote.ambiguous.size};
}
