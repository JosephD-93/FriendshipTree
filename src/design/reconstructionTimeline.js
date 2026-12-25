// A display projection only: every original record and its exact times survive.
const ordered=rows=>[...rows].sort((a,b)=>a.start-b.start||a.end-b.end||String(a.id).localeCompare(String(b.id)));
const anchor=r=>["location","journey"].includes(r.kind);
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
export function reconstructionTimeline(entries=[],records=[],places=[]){
 const byId=new Map(records.map(r=>[r.id,r])),anchors=ordered(entries.filter(anchor)),groups=[];
 const compatible=(a,b)=>{
  if(a.end!==b.start||a.kind!==b.kind)return false;
  if(anchors.some(r=>r.id!==a.id&&r.id!==b.id&&(overlap(r,a)||overlap(r,b))))return false;
  if(a.kind==="location")return !!a.placeId&&a.placeId===b.placeId&&a.title===b.title&&!["uncertain","unidentified"].includes(a.state)&&!["uncertain","unidentified"].includes(b.state);
  const aa=byId.get(a.recordId),bb=byId.get(b.recordId);
  return !!aa?.mode&&aa.mode===bb?.mode&&aa.mode!=="unknown"&&aa.mode!=="vehicle"&&(a.title===b.title||(!aa.from&&!aa.to&&a.title.toLowerCase()===aa.mode)||(!bb.from&&!bb.to&&b.title.toLowerCase()===bb.mode));
 };
 for(const r of anchors){
  const g=groups.at(-1);
  if(g&&compatible(g.members.at(-1),r)){g.end=r.end;if(g.kind==="journey"&&r.title.includes(" → ")&&!g.title.includes(" → "))g.title=r.title;g.members.push(r);g.state=g.members.every(m=>m.state==="confirmed")?"confirmed":g.members.some(m=>["uncertain","unidentified"].includes(m.state))?"uncertain":"inferred";}
  else groups.push({...r,members:[r]});
 }
 const wifi=entries.filter(r=>r.kind==="wifi"&&r.placeId);
 // Candidate only; never rewrite unknown stays from a network association.
 for(const g of groups){
  if(g.kind!=="location"||!["uncertain","unidentified"].includes(g.state)||!/^unidentified|^unknown/i.test(g.title)||g.members.length!==1)continue;
  const matches=wifi.filter(w=>overlap(w,g)),ids=[...new Set(matches.map(w=>w.placeId))];
  if(ids.length!==1)continue;
  const p=places.find(p=>p.id===ids[0]&&p.status==="recognised");if(!p)continue;
  const ranges=ordered(matches.map(w=>({...w,start:Math.max(w.start,g.start),end:Math.min(w.end,g.end)})));let covered=0,last=g.start;
  for(const r of ranges){covered+=Math.max(0,r.end-Math.max(last,r.start));last=Math.max(last,r.end)}
  if(covered>=.8*(g.end-g.start))g.candidate={placeId:p.id,title:p.name,coverage:covered/(g.end-g.start)};
 }
 return {groups,activities:ordered(entries.filter(r=>["activity","suggestion","food"].includes(r.kind))),rails:{
  wifi:ordered(entries.filter(r=>["wifi","bluetooth"].includes(r.kind))),
  motion:ordered(entries.filter(r=>["motion","fit"].includes(r.kind))),
  health:ordered(entries.filter(r=>["health","exercise"].includes(r.kind))),
  markers:ordered(entries.filter(r=>!anchor(r)&&!["activity","suggestion","food","wifi","bluetooth","motion","fit","health","exercise"].includes(r.kind)))
 }};
}
// For overlapping intervals or point markers use parallel sublanes, never move
// the timestamp to make a label fit. Point hit targets may share a cluster.
export function reconstructionLanes(rows,scale=3){
 const ends=[];return ordered(rows).map(row=>{const start=row.start*scale,end=Math.max(start+16,row.end*scale);let lane=ends.findIndex(v=>v<=start);if(lane<0)lane=ends.length;ends[lane]=end;return {row,lane}});
}
export function quickConfirmable(row,records,places,limit){
 if(!row||row.state!=="inferred"||!["location","journey"].includes(row.kind)||row.end>limit)return false;
 const r=records.find(r=>r.id===row.recordId);
 if(!r||r.start!==row.start||r.end!==row.end||r.gap||r.finished===false||r.ambiguous||r.reviewOnly||r.bestEstimate||r.manualReview||r.manualEdit||r.corrected||r.route||r.railService)return false;
 if((r.journey?"journey":"location")!==row.kind||r.placeId!==row.placeId||String(r.name||r.title||"Unidentified")!==row.title)return false;
 if(records.some(o=>o.id!==r.id&&!o.gap&&overlap(o,r)))return false;
 return r.journey?["walking","running","cycling","car","bus","train"].includes(r.mode):r.status==="recognised"&&places.some(p=>p.id===r.placeId&&p.status==="recognised");
}

 // Allocate widths locally: a conflict at noon must not halve every card all day.
 export function reconstructionClusterLanes(rows,scale=3){
  const result=[];let cluster=[],end=-Infinity;
  const flush=()=>{if(!cluster.length)return;const lanes=reconstructionLanes(cluster,scale),count=Math.max(1,...lanes.map(p=>p.lane+1));result.push(...lanes.map(p=>({...p,count})));cluster=[];end=-Infinity};
  for(const row of ordered(rows)){const start=row.start*scale;if(start>=end)flush();cluster.push(row);end=Math.max(end,start+16,row.end*scale)}flush();return result;
 }

const majorTimes=new Set([480,720,960,1200,1440]);
export function reconstructionTimeMarks(dayspan){
 const end=Math.max(0,Math.min(1440,Number(dayspan)||0));
 const marks=Array.from({length:Math.ceil(end/30)},(_,i)=>({minute:i*30,major:majorTimes.has(i*30),terminal:false}));
 if(majorTimes.has(end))marks.push({minute:end,major:true,terminal:true});
 return marks;
}
export function reconstructionColumns(groups=[]){
 return {locations:groups.filter(r=>r.kind==="location"),journeys:groups.filter(r=>r.kind==="journey")};
}
// A linked place's existing number is compact; otherwise show the actual
// saved network name. The original evidence title remains in the detail view.
export function reconstructionConnectionLabel(row,places=[]){
 const place=places.find(p=>p.id===row.placeId);
 const title=String(row.title||"");
 const linkedName=String(place?.name||title.split(" → ")[1]||"");
 const number=linkedName.match(/^\s*(\d+[a-z]?)\b/i)?.[1];
 return number||title.replace(/^Wi-Fi:\s*/i,"").split(" → ")[0].trim()||linkedName||"Wi-Fi";
}
