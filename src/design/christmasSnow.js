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
 const l=a*.65,r=b*.65;
 const overlap=l+r-gap,vertical=Math.min(leftTop+a,rightTop+b)-Math.max(leftTop,rightTop);
 const joined=gap>0&&gap<=12&&a>.35&&b>.35&&overlap>0&&vertical>0;
 const fill=joined?clamp(overlap/7,0,1):0;
 return {leftReach:l,rightReach:r,joined,fill,sag:joined?Math.min(gap*.8,vertical*.8)*(1-fill):0,thickness:joined?Math.min(vertical,Math.max(.2,overlap*.8)):0};
}
