// Relative marker width is a visual aid, not a relationship or person score.
export function contactMarkerWidth(days,windowDays=30){
 if(days===null||days===undefined)return null;
 if(!Number.isFinite(days)||!Number.isFinite(windowDays)||windowDays<=0)return 0;
 return Math.round(Math.max(0,Math.min(1,days/windowDays))*100);
}
export function contactMarkerLabel(days,windowDays=30){
 return days===null||days===undefined?"No imported history":days+" observed day"+(days===1?"":"s")+" out of "+windowDays;
}
