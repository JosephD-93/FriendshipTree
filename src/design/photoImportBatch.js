// Only the current image is decoded; keep the remaining File references
// in selection order. Release each processed File immediately.
export function newPhotoBatch(files){const list=Array.from(files||[]).filter(Boolean);return {files:list,total:list.length,index:0,saved:0,skipped:0}}
export function photoBatchRemaining(batch){return Math.max(0,batch.total-batch.index)}
export function advancePhotoBatch(batch,outcome){
 if(!photoBatchRemaining(batch)||!["saved","skipped"].includes(outcome))return batch;
 const files=batch.files.slice();files[batch.index]=null;
 return {...batch,files,index:batch.index+1,saved:batch.saved+Number(outcome==="saved"),skipped:batch.skipped+Number(outcome==="skipped")};
}
