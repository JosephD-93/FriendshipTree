// Do not show a complete ring before the operation has actually finished.
export function photoProgressPercent(progress){
  if(progress?.status==="complete")return 100;
  const done=Number(progress?.done),total=Number(progress?.total);
  if(!Number.isFinite(done)||!Number.isFinite(total)||total<=0)return 0;
  return Math.min(95,Math.max(0,Math.round(done/total*20)*5));
}
