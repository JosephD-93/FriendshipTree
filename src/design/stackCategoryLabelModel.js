// Rail coordinates are local to the unrotated Stack; the viewport may extend
// beyond either end of this rail. Keep its title nearest the viewport centre.
export function categoryLabelCenter(height,extent,visibleStart,visibleEnd){
 const half=Math.min(height,extent)/2,center=(visibleStart+visibleEnd)/2;
 const low=Math.max(half,visibleStart+half),high=Math.min(height-half,visibleEnd-half);
 return low<=high?Math.max(low,Math.min(center,high)):Math.max(half,Math.min(height-half,center));
}
export function categoryLabelVisible(height,extent,start,end){
 return extent<=Math.max(0,Math.min(height,end)-Math.max(0,start));
}
export function categoryLabelFontSize(width,body=14){
 return Math.max(10,Math.floor(Math.min(24,body*1.5,(width-8)/1.1)));
}
