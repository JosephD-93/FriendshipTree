// Use the visible map rectangle rather than assuming bottom navigation.
const clamp=(n,min,max)=>Math.max(min,Math.min(Math.max(min,max),n));
export function mapFabBounds(width,height,nav=null){
 const w=Math.max(1,width),h=Math.max(1,height),b={left:8,top:8,right:w-8,bottom:h-64};
 if(nav&&nav.width>0&&nav.height>0){
  if(nav.height>=h*.6&&nav.width<w*.4){
   b.bottom=h-8;
   if(nav.left<=w*.15)b.left=Math.max(8,nav.right+8);
   else if(nav.right>=w*.85)b.right=Math.min(w-8,nav.left-8);
  }else if(nav.width>=w*.5&&nav.bottom>=h-20){
   b.bottom=Math.min(h-8,nav.top-8);
  }
 }
 return b;
}
export function mapFabPosition(bounds,pos,size=52){
 const {left,top,right,bottom}=bounds,edge=["left","right","top","bottom"].includes(pos?.edge)?pos.edge:"left";
 const offset=Number.isFinite(pos?.offset)?clamp(pos.offset,0,1):.3;
 const px=edge==="left"?left:edge==="right"?Math.max(left,right-size):clamp(left+offset*(right-left)-size/2,left,right-size);
 const py=edge==="top"?top:edge==="bottom"?Math.max(top,bottom-size):clamp(top+offset*(bottom-top)-size/2,top,bottom-size);
 return {px,py,edge};
}
export function snapMapFab(bounds,x,y){
 const {left,right,top,bottom}=bounds,d={left:Math.abs(x-left),right:Math.abs(right-x),top:Math.abs(y-top),bottom:Math.abs(bottom-y)};
 const edge=Object.keys(d).reduce((a,b)=>d[a]<=d[b]?a:b);
 return {edge,offset:clamp(edge==="left"||edge==="right"?(y-top)/Math.max(1,bottom-top):(x-left)/Math.max(1,right-left),.05,.95)};
}
export function clampMapFabTool(bounds,x,y,size=44){
 return {x:clamp(x,bounds.left,bounds.right-size),y:clamp(y,bounds.top,bounds.bottom-size)};
}
