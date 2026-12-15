// Optional, non-additive indications of how an experience supported each life area.
// These are reflections, not a score for a person or relationship.
export const CONTRIBUTION_KEY="ft_activity_contributions_v1";
export const CONTRIBUTION_LEVELS=[{value:1,label:"A little"},{value:2,label:"Meaningfully"},{value:3,label:"Strongly"}];
export function validLevel(value){return Number.isInteger(value)&&value>=1&&value<=3?value:null;}
export function normaliseContributions(values){
 if(!values||typeof values!=="object"||Array.isArray(values))return {};
 return Object.fromEntries(Object.entries(values).filter(([id,value])=>/^[a-z][a-z0-9_-]*$/.test(id)&&validLevel(value)!==null));
}
export function rateExperience(entry,ratings,at=new Date().toISOString()){
 return {...entry,contributions:normaliseContributions(ratings),contributionsReviewedAt:at};
}
export function readContributions(storage){try{const value=JSON.parse(storage.getItem(CONTRIBUTION_KEY)||"[]");return Array.isArray(value)?value:[]}catch{return []}}
export function saveContributions(storage,items){storage.setItem(CONTRIBUTION_KEY,JSON.stringify(items));}
