// Pure foreground scheduling policy; no network or Android wake-up side effects.
export const MINUTE=60000;
export const SYNC_DELAY={resume:3000,edit:10000,minimum:30000,active:MINUTE,idleMax:15*MINUTE,retryMax:5*MINUTE};
export function nextSyncDelay({previous=MINUTE,result,failures=0,dirty=false}={}){
 if(!result?.ok){const n=Math.min(5,Math.max(0,failures));return Math.min(SYNC_DELAY.retryMax,MINUTE*2**n);}
 if(dirty)return SYNC_DELAY.minimum;
 const changes=[result.stackResult,result.detailResult,result.locationResult,...(result.recordResults||[])].some(r=>(r?.sent||0)+(r?.received||0)>0);
 return changes?SYNC_DELAY.active:Math.min(SYNC_DELAY.idleMax,Math.max(MINUTE,previous*2));
}
export function nextWakeAt({now,lastStarted=0,requested=0,notBefore=0}){
 return Math.max(now+requested,lastStarted+SYNC_DELAY.minimum,notBefore);
}
export function eligibleRecordGroups({storage,account,groups}){
 if(!account)return [];
 return Object.entries(groups).filter(([group,collections])=>{
  if(group==="nutrition"&&collections.includes("foodLogs")&&storage.getItem("friendshiptree_nutrition_v2_sync_consent:"+account)!=="1")return false;
  if(group!=="planner"&&storage.getItem("friendshiptree_"+group+"_sync_consent:"+account)!=="1")return false;
  return collections.length>0&&collections.every(c=>{
   try{const v=JSON.parse(storage.getItem("friendshiptree_record_sync_v1:"+account+":"+c)||"null");return !!v?.seedId&&Object.hasOwn(v,"head");}catch{return false;}
  });
 }).map(([group])=>group);
}

 // Yield the shared workspace after every automatic pass. A small random
 // offset stops installations that resume together retrying in lockstep.
export function handoffDelay({result,random=0.5}={}){
 const jitter=Math.round(Math.max(0,Math.min(1,random))*30000);
 return (result?.ok?60000:45000)+jitter;
}
export function chooseAutomaticGroup(groups,cursor=0){
 if(!groups.length)return {group:null,next:0};
 const i=Math.max(0,Math.floor(cursor))%groups.length;
 return {group:groups[i],next:(i+1)%groups.length};
}
