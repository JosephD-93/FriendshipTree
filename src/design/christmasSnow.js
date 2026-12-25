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
export function dustAfterShake(pile){for(let i=0;i<pile.length;i++)pile[i]=Math.max(.15,pile[i]*.14)}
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
