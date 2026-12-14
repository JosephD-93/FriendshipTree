// Marker preferences contain identities only. Laboratory preferences belong inside the encrypted vault.
export const BODY_MARKER_PREFS_KEY="ft_body_marker_preferences_v1";
const ids=a=>Array.isArray(a)?[...new Set(a.filter(k=>typeof k==="string"&&k.length>0&&k.length<=1024))]:[];
export function markerPrefs(raw){
 const p={order:ids(raw?.order),favourites:ids(raw?.favourites)};
 const units=Object.fromEntries(Object.entries(raw?.units||{}).filter(([id,u])=>id.length<=1024&&typeof u==="string"&&u.length<=32));
 if(Object.keys(units).length)p.units=units;return p;
}
export function setMarkerUnit(raw,id,unit){const p=markerPrefs(raw);return markerPrefs({...p,units:{...p.units,[id]:unit}})}
export function orderedMarkers(items,raw){
 const {order}=markerPrefs(raw),map=new Map(items.map(r=>[r.id,r]));
 const sorted=[...map.values()].sort((a,b)=>a.label.localeCompare(b.label,"en",{sensitivity:"base",numeric:true})||String(a.unit||"").localeCompare(String(b.unit||""))||a.id.localeCompare(b.id));
 const saved=order.filter(k=>map.has(k));const used=new Set(saved);
 return [...saved.map(k=>map.get(k)),...sorted.filter(r=>!used.has(r.id))];
}
export function toggleMarker(raw,id){const p=markerPrefs(raw);return {...p,favourites:p.favourites.includes(id)?p.favourites.filter(k=>k!==id):[...p.favourites,id]}}
export function moveMarker(raw,items,visibleIds,id,target){
 const p=markerPrefs(raw),all=orderedMarkers(items,p).map(r=>r.id),visible=new Set(visibleIds),shown=all.filter(k=>visible.has(k));
 const from=shown.indexOf(id),to=shown.indexOf(target);if(from<0||to<0||from===to)return p;
 shown.splice(from,1);shown.splice(to,0,id);let i=0;
 return {...p,order:[...all.map(k=>visible.has(k)?shown[i++]:k),...p.order.filter(k=>!all.includes(k))]};
}
export const resetMarkerOrder=raw=>({...markerPrefs(raw),order:[]});
export function readBodyMarkerPrefs(storage=localStorage){try{return markerPrefs(JSON.parse(storage.getItem(BODY_MARKER_PREFS_KEY)||"null"))}catch{return markerPrefs()}}
export const extraMarkerId=r=>"additional:"+JSON.stringify([String(r.reportedName||r.name||"").trim().toLowerCase(),String(r.unit||"").trim()]);
