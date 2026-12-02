import {useLayoutEffect,useSyncExternalStore} from "react";
import {distanceMetres} from "./locationHistory.js";
let snapshot=[],writer=null;
const listeners=new Set();
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
const getSnapshot=()=>snapshot;
export const useMapPeople=()=>useSyncExternalStore(subscribe,getSnapshot,getSnapshot);
export function useMapPeopleBridge(nodes,setNodes){
 useLayoutEffect(()=>{snapshot=nodes.filter(n=>n.id==="me"||n.type==="friend");writer=setNodes;for(const fn of listeners)fn();return()=>{writer=null}},[nodes,setNodes]);
}
export function readHome(person){try{const h=JSON.parse(person?.homeLocation||"null");return h&&Number.isFinite(h.lat)&&Number.isFinite(h.lng)&&Math.abs(h.lat)<=85&&Math.abs(h.lng)<=180?h:null}catch{return null}}
export function setPersonHome(id,place){
 if(!writer)return false;
 const value=place?JSON.stringify({lat:place.lat,lng:place.lng,placeId:place.id}):"";
 writer(nodes=>nodes.map(n=>n.id===id&&(n.id==="me"||n.type==="friend")?{...n,homeLocation:value}:n));return true;
}
export function attachHomes(places,people){
 const result=places.map(p=>({...p,homePeople:[]}));
 for(const person of people){const h=readHome(person);if(!h)continue;
  let target=result.find(p=>p.id===h.placeId&&distanceMetres(p,h)<30);
  if(!target){const near=result.filter(p=>distanceMetres(p,h)<15);if(near.length===1)target=near[0];}
  if(!target){target={id:"home:"+h.lat.toFixed(6)+","+h.lng.toFixed(6),lat:h.lat,lng:h.lng,name:"Home",status:"recognised",radius:25,aliases:[],homePeople:[],stats:{count:0,minutes:0,average:0,latest:"",intervals:[]}};const same=result.find(p=>p.id===target.id);if(same)target=same;else result.push(target);}
  target.homePeople.push({id:person.id,name:person.id==="me"?"Me":person.label||person.contactName||"Unnamed person"});
 }
 return result;
}
