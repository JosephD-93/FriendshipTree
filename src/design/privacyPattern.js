// Coordinates are normalized to the 100 x 100 pattern board.
// Find the first point where a sampled line enters each dot's hit circle.
export const patternDots=Array.from({length:9},(_,i)=>({x:20+i%3*30,y:20+Math.floor(i/3)*30}));
export function appendPatternSegment(selected,from,to,radius=12){
 if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return selected;
 const dx=to.x-from.x,dy=to.y-from.y,a=dx*dx+dy*dy,seen=new Set(selected),hits=[];
 for(let i=0;i<patternDots.length;i++){
  if(seen.has(i))continue;
  const x=from.x-patternDots[i].x,y=from.y-patternDots[i].y,c=x*x+y*y-radius*radius;
  let t;if(c<=0)t=0;else if(a>0){const b=x*dx+y*dy,disc=b*b-a*c;if(disc>=0){const entry=(-b-Math.sqrt(disc))/a;if(entry>=0&&entry<=1)t=entry;}}
  if(t!==undefined)hits.push({i,t});
 }
 return hits.length?[...selected,...hits.sort((a,b)=>a.t-b.t||a.i-b.i).map(h=>h.i)]:selected;
}
export function tracePattern(selected,previous,samples){
 let dots=selected,last=previous;for(const point of samples){dots=appendPatternSegment(dots,last||point,point);last=point;}
 return {dots,last};
}
