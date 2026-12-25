// Chronological navigation is independent of the user's scroll position.
const compare=(a,b)=>a.start-b.start||a.end-b.end||String(a.id).localeCompare(String(b.id));
export function orderedTimelineReview(rows=[]){return rows.filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>=r.start).slice().sort(compare)}
export function stepTimelineReview(rows,cursor,direction=1){
 const sorted=orderedTimelineReview(rows);if(!sorted.length)return null;
 if(!cursor)return direction<0?sorted.at(-1):sorted[0];
 const i=sorted.findIndex(r=>r.id===cursor.id);
 if(i>=0)return sorted[(i+(direction<0?-1:1)+sorted.length)%sorted.length];
 // The just-reviewed row may disappear after confirmation or deferral.
 if(direction<0)return sorted.findLast(r=>compare(r,cursor)<0)||sorted.at(-1);
 return sorted.find(r=>compare(r,cursor)>0)||sorted[0];
}
export function reviewInterval(row,dayspan,scale){
 const height=Math.max(0,dayspan*scale),size=Math.min(height,Math.max(14,(row.end-row.start)*scale));
 return {top:Math.max(0,Math.min(height-size,row.start*scale-(row.end===row.start?size/2:0))),height:size};
}

export function compactEvidenceOverlaps(e,row){return e.start===e.end?e.start>=row.start&&e.start<row.end:e.start<row.end&&e.end>row.start}
