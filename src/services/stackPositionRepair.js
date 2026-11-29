import {stackPositions} from "./stackSyncCore.js";
// Use the renderer's actual coordinates, not a guessed order for visible people.
// Reserve every non-conflicting hidden position before relocating hidden overlaps.
export function prepareStackRepair(current,rendered,nodes){
  const ids=nodes.map(n=>n.id);
  const stored=stackPositions(current,ids),visible=stackPositions(rendered,ids);
  if(!Object.keys(visible).length)throw Error("Open Stack view on this device before reviewing overlapping positions");
  const next={...current},occupied=new Set(),deferred=[],changes=[];
  const cell=(k,p)=>k.split(":")[0]+":"+p.row+":"+p.col;
  const assign=(k,p)=>{next[k]=p;occupied.add(cell(k,p));};
  for(const [k,p] of Object.entries(visible)){
    if(occupied.has(cell(k,p)))throw Error("Rendered Stack still has an overlap; no repair applied");
    assign(k,p);
  }
  for(const [k,p] of Object.entries(stored)){
    if(Object.hasOwn(visible,k))continue;
    if(occupied.has(cell(k,p)))deferred.push([k,p]);
    else assign(k,p);
  }
  for(const [k,p] of deferred){
    let found=null;
    for(let ring=1;ring<=100&&!found;ring++)for(let dc=-ring;dc<=ring&&!found;dc++)for(let dr=-ring;dr<=ring&&!found;dr++){
      if(Math.max(Math.abs(dc),Math.abs(dr))!==ring)continue;
      const candidate={col:p.col+dc,row:p.row+dr};
      if(candidate.col>=0&&candidate.col<4&&candidate.row>=0&&candidate.row<=10000&&!occupied.has(cell(k,candidate)))found=candidate;
    }
    if(!found)throw Error("No nearby free position; no repair applied");
    assign(k,found);
  }
  for(const [key,p] of Object.entries(stackPositions(next,ids))){
    const before=stored[key];
    if(before?.row===p.row&&before?.col===p.col)continue;
    const id=key.slice(key.indexOf(":")+1);
    const name=nodes.find(n=>n.id===id)?.label||id;
    changes.push({key,name,before:before||null,after:p,visible:Object.hasOwn(visible,key)});
  }
  return {next,changes};
}
