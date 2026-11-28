// Pure sync primitives. Not connected to storage or Drive; no side effects.
function stableJson(value) {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (value && Object.getPrototypeOf(value) === Object.prototype) return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + stableJson(value[k])).join(",") + "}";
  throw new Error("Expected JSON record data");
}

function equal(a,b) { return a === undefined || b === undefined ? a === b : stableJson(a) === stableJson(b); }

function validateRecord(value) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || typeof value.deleted !== "boolean") throw new Error("Invalid record envelope");
  if (value.deleted ? Object.hasOwn(value,"value") : !Object.hasOwn(value,"value")) throw new Error("Invalid record contents");
  stableJson(value);
}

export function mergeRecords(base, local, remote) {
  for (const map of [base,local,remote]) {
    if (!map || Object.getPrototypeOf(map) !== Object.prototype) throw new Error("Invalid record map");
    for (const [id,record] of Object.entries(map)) { if (!id) throw new Error("Missing record ID"); validateRecord(record); }
  }
  const get=(map,key)=>Object.hasOwn(map,key)?map[key]:undefined;
  const records=[], conflicts=[];
  for (const id of [...new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])].sort()) {
    const ancestor=get(base,id);
    // Missing means not supplied, not deleted. Deletions require explicit tombstones.
    const left=get(local,id)??ancestor, right=get(remote,id)??ancestor;
    let result;
    if (equal(left,right)) result=left;
    else if (equal(left,ancestor)) result=right;
    else if (equal(right,ancestor)) result=left;
    else { conflicts.push({id,base:ancestor??null,local:left??null,remote:right??null}); continue; }
    if (result!==undefined) records.push([id,result]);
  }
  // Do not publish any merged state until conflicts are resolved and all references checked.
  return {records:Object.fromEntries(records),conflicts,canPublish:conflicts.length===0};
}

export function planRecoveryPoints(existing, candidate) {
  const valid=p=>p && typeof p.id==="string" && p.id.length>0 && Number.isSafeInteger(p.generation) && p.generation>=0 && p.verified===true;
  if (!Array.isArray(existing)||existing.length>2||!existing.every(valid)||!valid(candidate)) throw new Error("Recovery point must be verified; existing state must have at most two verified points");
  if (new Set(existing.map(p=>p.id)).size!==existing.length||new Set(existing.map(p=>p.generation)).size!==existing.length) throw new Error("Duplicate recovery point");
  if (existing.some(p=>p.id===candidate.id||p.generation>=candidate.generation)) throw new Error("Candidate must be a newer distinct committed generation");
  const ordered=[candidate,...existing].sort((a,b)=>b.generation-a.generation);
  // Caller must commit the new index atomically before considering cleanup. No deletion here.
  return {keep:ordered.slice(0,2),retireAfterCommit:ordered.slice(2).map(p=>p.id)};
}
