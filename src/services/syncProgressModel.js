// Pure timing model; repeated reports within a phase do not restart its timer.
// A phase may occur in several categories, so elapsed time is accumulated.
export function startProgress(selected,now=Date.now()){
 return {startedAt:now,phaseAt:now,phase:"prepare",group:null,groupAt:now,phaseTimes:{},groupTimes:{},selected:[...selected],done:[],transfer:null};
}
export const PHASES=[["prepare","Preparing synchronisation"],["queue","Waiting for other device"],["local","Checking local changes"],["cloud","Checking Drive changes"],["reconcile","Reconciling records"],["upload","Uploading changed records"],["download","Downloading changed records"],["photoLocal","Checking local photos"],["photoCloud","Checking Drive photos"],["photoUpload","Uploading photos"],["photoDownload","Downloading photos"],["verify","Verifying synchronisation"],["ack","Confirming device acknowledgements"],["review","Waiting for review"],["exchange","Exchanging records"]];
export function classifyStage(message,group){
 const m=String(message||"");
 if(/waiting for other device/i.test(m))return "queue";
 if(/preparing synchronisation|sync access acquired/i.test(m))return "prepare";
 if(/review|approval|confirm transfer/i.test(m))return "review";
 if(/acknowledg/i.test(m))return "ack";
 if(/verif|waiting for drive revision/i.test(m)&&!/download/i.test(m))return "verify";
 if(group==="photos"){
  if(/download/i.test(m))return "photoDownload";
  if(/upload/i.test(m))return "photoUpload";
  if(/cloud|drive/i.test(m))return "photoCloud";
  if(/local|checking photos|checking gallery|photo library/i.test(m))return "photoLocal";
 }
 if(/receiving|download/i.test(m))return "download";
 if(/upload|sharing|publishing/i.test(m))return "upload";
 if(/reconcil/i.test(m))return "reconcile";
 if(/drive|cloud/i.test(m))return "cloud";
 if(/checking|local/i.test(m))return "local";
 return "exchange";
}
export function advanceProgress(p,{phase=p.phase,group=p.group,now=Date.now()}={}){
 const next={...p};
 if(phase!==p.phase){next.phaseTimes={...p.phaseTimes,[p.phase]:(p.phaseTimes[p.phase]||0)+Math.max(0,now-p.phaseAt)};next.phaseAt=now;next.phase=phase;}
 if(group!==p.group){next.groupTimes={...p.groupTimes,...(p.group?{[p.group]:(p.groupTimes[p.group]||0)+Math.max(0,now-p.groupAt)}:{})};next.group=group;next.groupAt=now;}
 return next;
}
export function finishProgress(p,now=Date.now()){
 const q=advanceProgress(p,{phase:null,group:null,now});
 return {...q,finishedAt:now};
}
export const retryGroups=(selected,done,result)=>selected.filter(id=>!done.includes(id)||id==="photos"&&!!(result.issues||result.missingOwners||result.photosDeferred));
export const formatElapsed=ms=>{const seconds=Math.max(0,Math.ceil((Number.isFinite(ms)?ms:0)/1000));return seconds<60?seconds+"s":Math.floor(seconds/60)+"m "+String(seconds%60).padStart(2,"0")+"s";};
