// Coordinates in a 24 x 24 icon. Walking feet share a baseline; running alternates.
export const WALKING_STEPS=Object.freeze([{x:8,y:12,angle:0},{x:16,y:12,angle:0}]);
export const RUNNING_STEPS=Object.freeze([{x:7.5,y:5,angle:-12},{x:16.5,y:12,angle:12},{x:7.5,y:19,angle:-12}]);
export function journeyArrowLayout(mode,height=Infinity){const h=Number.isFinite(height)?Math.max(0,height):Infinity;return {showIcon:mode!=="unknown"&&!!mode&&h>=36,short:h<12};}
