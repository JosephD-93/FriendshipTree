import React,{useState} from "react";
import {displayPhoto} from "../services/photoThumbnails.js";
import "./PhotoProgressIndicator.css";
export function GalleryLoading({label="Loading photos…"}){
  return <div role="status" className="ft-gallery-loading"><span className="ft-gallery-spinner" aria-hidden="true"/><span>{label}</span></div>;
}
// One tile's load state is independent of every other tile. Keep original for
// click/recrop, and fall back to it if a cached derivative fails to decode.
export function GalleryPhotoImage({src,thumbnail,pending=false,style,alt=""}){
  const candidate=thumbnail||displayPhoto(src);
  const [failed,setFailed]=useState(null),[loaded,setLoaded]=useState(null),[error,setError]=useState(null);
  const url=failed===candidate?src:candidate;
  const ready=!!url&&loaded===url&&!pending,broken=(!url||error===url)&&!pending;
  return <><div className="ft-gallery-placeholder" aria-hidden="true" style={{opacity:ready?0:1}}>{broken?<span>!</span>:<span className="ft-gallery-spinner"/>}</div>{!pending&&url&&!broken&&<img key={url} src={url} alt={alt} loading="lazy" decoding="async" onLoad={()=>setLoaded(url)} onError={()=>{if(url!==src)setFailed(candidate);else setError(url);}} style={{...style,opacity:ready?1:0,transition:"opacity .18s ease"}}/>}</>;
}
