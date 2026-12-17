// Geometry follows the measured navigation bar, not the device orientation.
export const QUICK_ADD_TILE=54;
const GAP=6,EDGE=8;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function quickAddLayout(w,h,nav,add,tile=QUICK_ADD_TILE){
 const side=nav&&nav.height>nav.width&&nav.height>h*.35;
 const cx=add&&add.width>0?add.left+add.width/2:w*7/8;
 const cy=add&&add.height>0?add.top+add.height/2:h-40;
 const common={position:"fixed",zIndex:999,boxSizing:"border-box",display:"flex",gap:GAP,padding:0,scrollbarWidth:"none"};
 if(side){
  const onRight=nav.left+nav.width/2>w/2;
  const inward=onRight?Math.max(EDGE,w-nav.left+EDGE):Math.max(EDGE,nav.right+EDGE);
  const maxWidth=Math.max(0,w-inward-EDGE);
  const up=cy>h/2;
  const verticalEdge=clamp(up?h-cy-tile/2:cy-tile/2,EDGE,Math.max(EDGE,h-tile-EDGE));
  const maxHeight=Math.max(0,h-verticalEdge-EDGE);
  return {
   side:true,onRight,up,
   anchorStyle:{...common,[onRight?"right":"left"]:inward,[up?"bottom":"top"]:verticalEdge,maxWidth,maxHeight,width:"max-content",height:"max-content",flexDirection:onRight?"row-reverse":"row",alignItems:up?"flex-end":"flex-start",overflowX:"auto",overflowY:"hidden"},
   rowStyle:{display:"flex",flexDirection:up?"column-reverse":"column",alignItems:"center",gap:GAP,flexShrink:0,maxHeight,minHeight:0},
   presetsStyle:{display:"flex",flexDirection:up?"column-reverse":"column",gap:GAP,overflowY:"auto",minHeight:0,maxHeight:Math.max(0,maxHeight-tile-GAP),scrollbarWidth:"none"}
  };
 }
 const bottom=clamp(h-(nav?.top??add?.top??h-68)+EDGE,EDGE,Math.max(EDGE,h-tile-EDGE));
 const right=clamp(w-cx-tile/2,EDGE,Math.max(EDGE,w-tile-EDGE));
 return {side:false,onRight:true,up:true,
  anchorStyle:{...common,right,bottom,maxWidth:Math.max(0,w-right-EDGE),maxHeight:Math.max(0,h-bottom-EDGE),width:"max-content",flexDirection:"column",alignItems:"flex-end",overflowY:"auto",overflowX:"hidden"},
  rowStyle:{display:"flex",flexDirection:"row-reverse",alignItems:"center",gap:GAP,maxWidth:"100%",minWidth:0,flexShrink:0},
  presetsStyle:{display:"flex",flexDirection:"row-reverse",gap:GAP,overflowX:"auto",minWidth:0,scrollbarWidth:"none"}
 };
}
