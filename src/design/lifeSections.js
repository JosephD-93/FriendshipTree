// IDs match the existing Overview life sections. They are independent of urgency categories.
export const lifeSections=[["health","Health"],["social","Social"],["mind","Mind"],["knowledge","Knowledge"],["creativity","Creativity"],["growth","Growth"],["purpose","Purpose"],["rest","Rest"],["security","Security"]];
export const sectionId=value=>lifeSections.some(([id])=>id===value)?value:null;
export const sectionLabel=value=>lifeSections.find(([id])=>id===value)?.[1]||"Unassigned";
export const GOAL_KEY="ft_activity_goals";
export function readGoals(storage){const raw=storage.getItem(GOAL_KEY);if(raw==null)return [];const parsed=JSON.parse(raw);if(!Array.isArray(parsed))throw Error("Invalid saved goals");return parsed;}
export function saveGoals(storage,goals){storage.setItem(GOAL_KEY,JSON.stringify(goals));}
// Keep the legacy primary dimensionId for existing calendars, backups and sync.
export function associatedSections(item){
 const ids=[item?.dimensionId,...(Array.isArray(item?.dimensionIds)?item.dimensionIds:[])];
 return [...new Set(ids.filter(id=>sectionId(id)))];
}
export function sectionItems(items,id){return items.filter(x=>associatedSections(x).includes(id));}
export function withAssociatedSections(item,ids){
 const valid=[...new Set((Array.isArray(ids)?ids:[]).filter(id=>sectionId(id)))];
 return {...item,dimensionId:valid[0]||sectionId(item?.dimensionId)||null,dimensionIds:valid};
}

// Explicit activity selections can also clear all areas; legacy primary IDs still work.
export function activitySectionFields(ids){const valid=[...new Set((Array.isArray(ids)?ids:[]).filter(id=>sectionId(id)))];return {dimensionId:valid[0]||null,dimensionIds:valid};}
