export const BAND_NAMES=["Very Low","Low","Good","Great","High","Very High"];
export const DIMENSIONS=[
  ["social","Social","#22C55E"],["health","Health","#EF4444"],["mind","Mind","#14B8A6"],
  ["knowledge","Knowledge","#3B82F6"],["creativity","Creativity","#9333EA"],["growth","Growth","#F97316"],
  ["purpose","Purpose","#EAB308"],["rest","Rest","#06B6D4"],["security","Security","#64748B"]
];
export const CENTER={x:220,y:210};
export const INNER_RADIUS=26;
export const BAND_WIDTH=22;
export const OUTER_RADIUS=INNER_RADIUS+6*BAND_WIDTH;
export const BOUNDARIES=Array.from({length:7},(_,i)=>INNER_RADIUS+i*BAND_WIDTH);
// Position is a continuous visual coordinate supplied by the caller, not a health score.
// No implicit conversion from activity totals, weekly targets or dimension health.
export function locate(position,index){
  if(!Number.isFinite(position)||position<0||position>6)return null;
  const angle=-Math.PI/2+index*2*Math.PI/DIMENSIONS.length;
  const radius=INNER_RADIUS+position*BAND_WIDTH;
  const tier=Math.min(5,Math.floor(position));
  return {x:CENTER.x+Math.cos(angle)*radius,y:CENTER.y+Math.sin(angle)*radius,radius,angle,tier};
}
export function gradientOpacity(radius){
  const start=BOUNDARIES[2],end=BOUNDARIES[4],peak=BOUNDARIES[3];
  if(radius<=start||radius>=end)return 0;
  return .5-.5*Math.cos(Math.PI*(radius-start)/(peak-start));
}
export const EXAMPLE_POSITIONS={social:3.25,health:4.5,mind:2.5,knowledge:3.4,creativity:5.6,growth:2.8,purpose:3.6,rest:.7,security:1.7};

// The existing health value is bounded 0..1. Keep the original Overview
// score and over-focus threshold, without rewriting any recorded activity.
// Position 3 is ideal; over-focus moves continuously towards the outer edge.
// The outer edge at 3x target is a display calibration, not a clinical threshold.
export const OVER_FOCUS_THRESHOLD=1.75;
export const OUTER_LOAD=3;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function liveBalance(dimensions){
 const positions={},details={};let total=0,count=0;
 for(const [key] of DIMENSIONS){
  const d=dimensions?.[key];
  if(!d||!Number.isFinite(d.health))continue;
  const health=clamp(d.health,0,1);
  const target=Number(d.weeklyTarget),effort=Number(d.weeklyScore);
  const load=Number.isFinite(target)&&target>0&&Number.isFinite(effort)&&effort>=0?effort/target:null;
  const excess=load===null?0:Math.max(0,load-OVER_FOCUS_THRESHOLD);
  const weight=clamp(excess/(OUTER_LOAD-OVER_FOCUS_THRESHOLD),0,1);
  const baseline=3*health;
  positions[key]=baseline+(6-baseline)*weight;
  // Match the previous Overview scoring: health less the over-focus penalty.
  const healthScore=Math.round(health*100);
  const score=Math.max(0,healthScore-excess*14);
  details[key]={healthScore,load,over:excess>0};
  total+=score;count++;
 }
 return {positions,details,score:count===DIMENSIONS.length?Math.round(total/count):null};
}
