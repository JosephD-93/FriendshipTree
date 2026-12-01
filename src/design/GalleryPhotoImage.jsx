import React,{useState} from "react";
import {displayPhoto} from "../services/photoThumbnails.js";
import "./PhotoProgressIndicator.css";
export function GalleryLoading({label="Loading photos…"}){
  return <div role="status" className="ft-gallery-loading"><span className="ft-gallery-spinner" aria-hidden="true"/><span>{label}</span></div>;
}
// The browser displays each local image as it decodes. Never hide an available
// original behind a pending thumbnail or an animation state.
export function GalleryPhotoImage({src,thumbnail,style,alt=""}){
  const candidate=thumbnail||displayPhoto(src);
  const [failed,setFailed]=useState(null),[loaded,setLoaded]=useState(null),[error,setError]=useState(null);
  const url=failed===candidate?src:candidate;
  const ready=!!url&&loaded===url,broken=!url||error===url;
  return <>{!ready&&<div className="ft-gallery-placeholder" aria-hidden="true">{broken?<span>!</span>:<span className="ft-gallery-skeleton"/>}</div>}{url&&!broken&&<img key={url} src={url} alt={alt} loading="lazy" decoding="async" onLoad={()=>setLoaded(url)} onError={()=>{if(url!==src)setFailed(candidate);else setError(url);}} style={{...style,position:"relative"}}/>}</>;
}
