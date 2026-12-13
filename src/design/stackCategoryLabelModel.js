// A native sticky slot is constrained by its rail automatically. The local
// scroll axis remains vertical even when the phone layout is rotated.
export function categoryLabelStickyTop(viewportHeight,extent){
 return Math.max(0,(viewportHeight-extent)/2);
}
export function categoryLabelFontSize(width,body=14){
 return Math.max(10,Math.floor(Math.min(24,body*1.5,(width-8)/1.1)));
}
