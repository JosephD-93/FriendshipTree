import React,{useRef,useState} from "react";
import {Users,Map as MapIcon,Check,X} from "lucide-react";
import {displayPhoto} from "../services/photoThumbnails.js";
import {cleanFaceTags,isTagPerson,setFaceTag,tagPeopleGroups,photoStackCells} from "./photoAttendance.js";
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}};
function PersonFace({person}){return person.img?<img src={displayPhoto(person.img)} alt=""/>:<span>{(person.label||"?").slice(0,1)}</span>}
export default function PhotoFaceTagger({photo,people=[],onTagPhoto,stamp}){
 const [tags,setTags]=useState(()=>[...new Set(photo.taggedNodeIds||[])]),[faces,setFaces]=useState(()=>cleanFaceTags(photo.faceTags,photo.taggedNodeIds||[])),[active,setActive]=useState(""),[mode,setMode]=useState("list"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[search,setSearch]=useState("");
 const busyRef=useRef(false),swipe=useRef(null),image=useRef(null);
 const persons=people.filter(isTagPerson),byId=new globalThis.Map(persons.map(p=>[p.id,p])),groups=tagPeopleGroups(people,read("ft_links",[])),filtered=p=>String(p.label||p.name||"").toLowerCase().includes(search.trim().toLowerCase()),cells=photoStackCells(persons.filter(filtered),read("ft_feed_positions",{}));
 const save=async(next,marks)=>{if(busyRef.current)return false;busyRef.current=true;setBusy(true);setError("");try{await onTagPhoto(photo.key,next,marks);setTags(next);setFaces(marks);return true}catch(e){setError(e.message||"Could not save tags. Try again.");return false}finally{busyRef.current=false;setBusy(false)}};
 const place=async e=>{e.stopPropagation();if(!active||!byId.has(active)||busyRef.current||!image.current)return;const r=image.current.getBoundingClientRect();if(!r.width||!r.height)return;const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;if(x<0||x>1||y<0||y>1)return;const id=active,next=[...new Set([...tags,id])];if(await save(next,setFaceTag(faces,id,x,y)))setActive("");};
 const choose=id=>{if(!busyRef.current)setActive(a=>a===id?"":id)};
 const remove=async id=>{if(await save(tags.filter(t=>t!==id),faces.filter(t=>t.personId!==id)))setActive(a=>a===id?"":a)};
 const start=e=>{swipe.current={x:e.clientX,y:e.clientY}};
 const end=e=>{const s=swipe.current;swipe.current=null;if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)setMode(dx>0?"map":"list")};
 const personButton=(p,style)=> <button type="button" key={p.id} className="ft-photo-person" style={style} aria-pressed={active===p.id} data-tagged={tags.includes(p.id)} onClick={()=>choose(p.id)} disabled={busy}><i><PersonFace person={p}/>{tags.includes(p.id)&&<Check className="ft-photo-person-check" size={13}/>}</i><span>{p.label||p.name||"Person"}</span></button>;
 return <div className="ft-face-tag-view" onClick={e=>e.stopPropagation()}>
  <div className={"ft-face-tag-image"+(active?" choosing":"")}><img ref={image} src={photo.dataUrl} alt="Journal photo" onClick={place}/>{faces.map(t=><button type="button" key={t.personId} className={"ft-face-marker"+(active===t.personId?" selected":"")} style={{left:t.x*100+"%",top:t.y*100+"%"}} aria-label={"Tagged "+(byId.get(t.personId)?.label||t.personId)} onClick={e=>{e.stopPropagation();choose(t.personId)}}><span>{byId.get(t.personId)?.label||"Tagged person"}</span></button>)}</div>
  <span className="ft-photo-tag-time">{stamp}</span>
  {onTagPhoto&&<section className="ft-cal-photo-people ft-face-picker">
   <header onPointerDown={start} onPointerUp={end} onPointerCancel={()=>swipe.current=null}><strong><Users size={16}/> {active?"Tap "+(byId.get(active)?.label||"their")+"’s face":"Tag people"}</strong><div role="group" aria-label="People picker view"><button type="button" aria-pressed={mode==="list"} onClick={()=>setMode("list")}><Users size={16}/> List</button><button type="button" aria-pressed={mode==="map"} onClick={()=>setMode("map")}><MapIcon size={16}/> Stack</button></div></header>
   <input type="search" aria-label="Find a person" placeholder="Find a person" value={search} onChange={e=>setSearch(e.target.value)}/>
   {active&&<small>Tap their face to tag or move the marker. <button type="button" disabled={busy} onClick={async()=>{if(await save([...new Set([...tags,active])],faces))setActive("")}}>Tag without marking a face</button></small>}
   <div className="ft-face-picker-scroll" onPointerDown={start} onPointerUp={end} onPointerCancel={()=>swipe.current=null}>
    {mode==="list"?groups.map(g=>{const matching=g.people.filter(filtered);return matching.length?<section key={g.id}><b>{g.label}</b><div className="ft-photo-person-list">{matching.map(p=>personButton(p))}</div></section>:null}):<div className="ft-photo-stack-grid" aria-label="Read-only Stack Map people positions">{cells.map(({person,row,col})=>personButton(person,{gridColumn:col+1,gridRow:row+1}))}</div>}
   </div>
   {!!tags.some(id=>byId.has(id))&&<div className="ft-photo-tagged-list" aria-label="Tagged attendees">{tags.filter(id=>byId.has(id)).map(id=><button key={id} type="button" disabled={busy} onClick={()=>remove(id)} title={"Remove "+byId.get(id).label}><i><PersonFace person={byId.get(id)}/></i>{byId.get(id).label}<X size={12}/></button>)}</div>}
   {error&&<small role="alert">{error}</small>}{busy&&<small role="status">Saving…</small>}
  </section>}
 </div>;
}
