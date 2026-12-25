// Decorative effect only: no diary writes, no sensor history.
export const SNOW_KEY="ft_christmas_snow_enabled",SNOW_EVENT="ft-christmas-snow-change";
export const SNOW_DEFAULTS=Object.freeze({size:4,speed:1,density:65,texture:65,bottom:55,corner:15});
export const christmasDay=day=>typeof day==="string"&&/^\d{4}-12-25$/.test(day);
export function snowEnabled(storage=globalThis.localStorage){try{return storage.getItem(SNOW_KEY)!=="off"}catch{return true}}
export function setSnowEnabled(enabled){try{localStorage.setItem(SNOW_KEY,enabled?"on":"off");window.dispatchEvent(new Event(SNOW_EVENT))}catch{}}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const grain=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)};
export function snowDepth(y,height,bottom=55){const f=clamp(y/Math.max(1,height),0,1);return 12*(1-(1-bottom/100)*Math.sqrt(f))}
export function addPowder(pile,i,amount,cap){for(let k=-2;k<=2;k++){const j=i+k;if(j>=0&&j<pile.length)pile[j]=Math.min(cap,pile[j]+amount*[1,.48,.16][Math.abs(k)])}}
export function dustAfterShake(pile){for(let i=0;i<pile.length;i++)pile[i]=pile[i]*.10}
export function shakeMagnitude(a){if(!a||![a.x,a.y,a.z].every(Number.isFinite))return 0;return Math.hypot(a.x,a.y,a.z)}
// Two distinct strong impulses, with cooldown, avoid ordinary walking triggers.
export function shakeDetector(){let last=-Infinity,cooldown=-Infinity;return (magnitude,t)=>{if(t<cooldown||magnitude<15)return false;if(t-last<80)return false;const hit=t-last<=420;last=t;if(hit){cooldown=t+1500;last=-Infinity;return true}return false}}

// Only bridge nearby buttons in the same physical row after both have a
// substantial cap. Never join different wrapped rows or selected page tabs.
export function snowBridge(a,b){
 if(!a||!b||!a.group||a.group!==b.group||Math.abs(a.y-b.y)>2)return 0;
 const gap=b.x-(a.x+a.width),depth=Math.min(a.mean||0,b.mean||0);
 if(gap<0||gap>12||depth<2.5)return 0;
 return Math.min(8,depth*.7)*clamp((depth-2.5)/2,0,1);
}
export const SCROLL_SETTLE_MS=180;
export const SNOW_REBUILD_MS=4000;
export function snowAccumulationGate(delay=SNOW_REBUILD_MS){
 let until=-Infinity;const dragging=new Set();
 const pause=t=>{until=Math.max(until,t+delay)};
 return {pause,begin:id=>dragging.add(id),end:(id,t)=>{if(dragging.delete(id))pause(t)},clear:t=>{if(dragging.size){dragging.clear();pause(t)}},canSettle:t=>dragging.size===0&&t>=until};
}

// The selected notebook tab is an elevation in the page's top silhouette.
// Inactive tabs are not snow surfaces: only the page-height shoulders below
// them and the selected tab's exposed top and sides are included.
export function notebookRoof(page,tab){
 if(!page||!tab||![page.left,page.right,tab.left,tab.right,tab.top,tab.bottom].every(Number.isFinite))return null;
 const left=page.left,right=page.right,x=clamp(tab.left,left,right),end=clamp(tab.right,left,right),top=tab.top,base=tab.bottom;
 if(right<=left||end<=x||base<=top)return null;
 const radius=Math.min(10,(end-x)/3,(base-top)/3);
 const segments=[{part:"left",x:left,y:base,width:x-left},{part:"top",x,y:top,width:end-x},{part:"right",x:end,y:base,width:right-end}].filter(s=>s.width>.5);
 return {left,right,x,end,top,base,radius,segments};
}
// Weight exposed corners without redistributing the layer every frame.
export function cornerPowder(depth,x,width){
 const distance=Math.min(Math.max(0,x),Math.max(0,width-x));
 return depth+Math.min(2.4,depth*.3)*Math.max(0,1-distance/12);
}
export function roofCling(depth){return clamp(depth*.24,0,2.8)}

// A rounded button supports snow lower on its shoulders than at its crown.
// The curve is the same quarter ellipse as the CSS border radius.
export function snowSupport(x,width,left=0,right=left){
 const r=x<left?left:x>width-right?right:0;
 if(!r)return 0;
 const u=clamp((x<left?left-x:x-(width-right))/r,0,1);
 return r*(1-Math.sqrt(1-u*u));
}
// Local snow depth, not a whole-surface average, determines coverage.
export function snowRuns(values,threshold=.18){
 const runs=[];let start=-1;
 for(let i=0;i<=values.length;i++){
  if(i<values.length&&values[i]>threshold){if(start<0)start=i;}
  else if(start>=0){runs.push([start,i-1]);start=-1;}
 }
 return runs;
}
// The inside foot of a raised tab traps powder above the page shoulder.
export function driftDepth(depth,distance){
 return depth+Math.min(8,depth*1.25)*Math.pow(clamp(1-distance/20,0,1),2);
}
export function releasedSnowCount(before,after,spacing){
 return Math.min(9,Math.max(0,Math.round((before-after)*spacing/4)));
}

// Each cap grows a rounded lateral lip. A bridge cannot exist before
// those lips intersect in both horizontal reach and vertical extent.
export function bridgeProfile(gap,leftDepth,rightDepth,leftTop,rightTop){
 const a=Math.max(0,leftDepth),b=Math.max(0,rightDepth);
 const l=a*.65,r=b*.65,overlap=l+r-gap;
 let contact=0,contactSag=0;
 if(gap>0&&gap<=12&&a>.35&&b>.35&&overlap>0){
  const from=Math.max(0,gap-r),to=Math.min(gap,l);
  for(let i=0;i<=32;i++){
   const x=from+(to-from)*i/32,u=x/gap;
   const la=a/2*Math.sqrt(Math.max(0,1-(x/l)**2)),rb=b/2*Math.sqrt(Math.max(0,1-((gap-x)/r)**2));
   const top=Math.max(leftTop+a/2-la,rightTop+b/2-rb);
   const bottom=Math.min(leftTop+a/2+la,rightTop+b/2+rb);
   if(bottom-top>contact){contact=bottom-top;contactSag=Math.max(0,top-(leftTop+(rightTop-leftTop)*u));}
  }
 }
 const joined=contact>0,fill=joined?clamp(overlap/7,0,1):0;
 return {leftReach:l,rightReach:r,joined,fill,sag:joined?Math.max(contactSag,Math.min(gap*.8,Math.min(a,b)*.45))*(1-fill):0,thickness:joined?Math.min(contact,Math.max(.15,overlap*.8)):0};
}

 // Keep the snowman buried until the actual dislodged flakes have cleared,
 // then give him a readable startled pause before the recovery animation.
 export const SNOWMAN_BURY_MS=550,SNOWMAN_HOLD_MS=2200,SNOWMAN_RECOVER_MS=1350;
 export function snowmanBurialStrength(released,accumulationMs){
  const amount=Math.max(0,Number(released)||0);
  return Math.max(clamp(amount/1800,0,1),clamp(accumulationMs/20000,0,1)*clamp(amount/300,0,1));
 }
 // Grow continuously to an organic mound; full size covers the whole snowman.
 export function snowmanMound(burial){const b=clamp(burial,0,1);return {reach:32*b,height:43*b};}
 export function snowmanReactionFrame(elapsed,clearElapsed,strength){
  const idle={burial:0,blink:false,shiver:0,recovering:false,progress:1,done:true};
  if(!Number.isFinite(elapsed))return idle;
  const hold=Number.isFinite(clearElapsed)?Math.max(0,Math.min(clearElapsed,elapsed-SNOWMAN_BURY_MS)):0;
  const progress=clamp((hold-SNOWMAN_HOLD_MS)/SNOWMAN_RECOVER_MS,0,1);
  if(progress>=1)return idle;
  const recovering=hold>=SNOWMAN_HOLD_MS;
  const blink=!recovering&&[350,950,1550].some(start=>hold>=start&&hold<start+140);
  return {burial:clamp(elapsed/SNOWMAN_BURY_MS,0,1)*strength*(1-progress),blink,
   shiver:recovering?Math.sin((hold-SNOWMAN_HOLD_MS)*.065)*3.4*(1-progress):0,recovering,progress,done:false};
 }

 // A single logical clock freezes every animation deadline during a modal.
 export function snowAnimationClock(){
  let previous=null,value=0,paused=false;
  return {sample(real,freeze){if(previous!==null&&!paused&&!freeze)value+=Math.max(0,real-previous);previous=real;paused=freeze;return value},now(real){return value+(previous!==null&&!paused?Math.max(0,real-previous):0)}};
 }
 // Continued deposition builds out from both exposed shoulders even when the
 // capped edge depth alone is too shallow to span a normal button gap.
 export function continuousBridgeProfile(gap,ad,bd,at,bt,ac,bc,age=0,dt=0){
  const depth=Math.min(ac,bc);
  const ready=gap>0&&gap<=12&&depth>=2.5&&Math.abs((at+ad)-(bt+bd))<=12;
  const next=ready?Math.min(14,Math.max(0,age)+Math.max(0,dt)):0;
  const growth=clamp(next/8,0,1);
  const extra=ready?growth*(gap/.65+4)/2:0;
  const a=Math.max(ad,ready?ac*.7:0)+extra,b=Math.max(bd,ready?bc*.7:0)+extra;
  const p=bridgeProfile(gap,a,b,at,bt);
  const fill=p.joined?Math.max(p.fill,clamp((next-3)/8,0,1)):0;
  return {...p,age:next,fill,sag:p.joined?p.sag*(1-fill):0,thickness:p.joined?Math.max(p.thickness,depth*.7*fill):0};
 }
