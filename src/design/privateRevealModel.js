// Cosmetic preferences only; never persist a private title or colour here.
export const REVEAL_KEY="ft_private_reveal_style_v1";
export const DEFAULT_REVEAL=Object.freeze({duration:1000,count:36,size:4,variable:true,speed:1});
const bound=(v,d,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
export function normalizeReveal(v={}){
 return {duration:Math.round(bound(v?.duration,1000,400,1800)),count:Math.round(bound(v?.count,36,0,80)),size:Math.round(bound(v?.size,4,2,9)),variable:typeof v?.variable==="boolean"?v.variable:true,speed:bound(v?.speed,1,.5,2)};
}
export function readReveal(storage){try{return normalizeReveal(JSON.parse(storage.getItem(REVEAL_KEY)||"{}"))}catch{return {...DEFAULT_REVEAL}}}
export function saveReveal(storage,settings){const value=normalizeReveal(settings);storage.setItem(REVEAL_KEY,JSON.stringify(value));return value;}
export function mixPixel(a,b,t){const p=Math.max(0,Math.min(1,t));return a.map((v,i)=>Math.round(v+(b[i]-v)*p));}
export function revealNoise(i){let v=Math.imul(i+1,0x9e3779b1);v^=v>>>16;v=Math.imul(v,0x85ebca6b);v^=v>>>13;return (v>>>0)/4294967296;}
export function flakeSpec(i,settings){const s=normalizeReveal(settings);return {size:s.size*(s.variable?.65+revealNoise(i*7+1)*.8:1),x:revealNoise(i*7+2),y:revealNoise(i*7+3),delay:.13+revealNoise(i*7+4)*.48,spin:(revealNoise(i*7+5)-.5)*5,drift:(revealNoise(i*7+6)-.5)*28};}
