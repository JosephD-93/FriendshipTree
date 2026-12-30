// Only the current image is decoded; keep the remaining File references
// in selection order. Release each processed File immediately.
export function newPhotoBatch(files){const list=Array.from(files||[]).filter(Boolean);return {files:list,total:list.length,index:0,saved:0,skipped:0}}
export function photoBatchRemaining(batch){return Math.max(0,batch.total-batch.index)}
export function advancePhotoBatch(batch,outcome){
 if(!photoBatchRemaining(batch)||!["saved","skipped"].includes(outcome))return batch;
 const files=batch.files.slice();files[batch.index]=null;
 return {...batch,files,index:batch.index+1,saved:batch.saved+Number(outcome==="saved"),skipped:batch.skipped+Number(outcome==="skipped")};
}

// Confirm a verified photo anywhere in the remaining queue without skipping
// the uncertain ones. Preserve their order and release the saved File.
export function saveVerifiedPhotoAt(batch,index){
 if(!Number.isInteger(index)||index<batch.index||index>=batch.total||!batch.files[index])return batch;
 const files=batch.files.slice();files.splice(index,1);files.splice(batch.index,0,null);
 return {...batch,files,index:batch.index+1,saved:batch.saved+1};
}
export function preferredJournalPhotoTime(choices){
 return choices.find(c=>c.source==="capture")||choices.find(c=>c.source==="selected-time");
}
export function journalPhotoReady(draft){
 return !!draft?.stamp&&!!draft.confirmed;
}

// Some Android document providers temporarily fail reads after a multi-selection.
// Retry only reads, never saves (which might already have committed).
export async function retryPhotoRead(read,{attempts=3,pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){let error;for(let i=0;i<attempts;i++){try{return await read()}catch(e){error=e;if(i+1<attempts)await pause(120*(i+1));}}throw error;}
