import React,{useState} from "react";
import {displayPhoto} from "../services/photoThumbnails.js";
import "./PhotoProgressIndicator.css";
import {PhotoInformation} from "./PhotoInformation.jsx";
export function GalleryLoading({label="Loading photos…"}){
  return <div role="status" className="ft-gallery-loading"><span className="ft-gallery-spinner" aria-hidden="true"/><span>{label}</span></div>;
}
// The browser displays each local image as it decodes. Never hide an available
// original behind a pending thumbnail or an animation state.
export function GalleryPhotoImage({src,thumbnail,style,alt="",record,owner}){
  const candidate=thumbnail||displayPhoto(src);
  const [failed,setFailed]=useState(null),[loaded,setLoaded]=useState(null),[error,setError]=useState(null);
  const [infoOpen,setInfoOpen]=useState(false);
  const url=failed===candidate?src:candidate;
  const ready=!!url&&loaded===url,broken=!url||error===url;
  return <>{broken?<button type="button" aria-label="View failed photo information" className="ft-gallery-placeholder" style={{width:"100%",border:0,pointerEvents:"auto",cursor:"pointer"}} onClick={e=>{e.stopPropagation();setInfoOpen(true);}}><span>!<small style={{display:"block",fontSize:10}}>File info</small></span></button>:!ready&&<div className="ft-gallery-placeholder" aria-hidden="true"><span className="ft-gallery-skeleton"/></div>}{url&&!broken&&<img key={url} src={url} alt={alt} loading="lazy" decoding="async" onLoad={()=>setLoaded(url)} onError={()=>{if(url!==src)setFailed(candidate);else setError(url);}} style={{...style,position:"relative"}}/>}{infoOpen&&<PhotoInformation record={{...record,dataUrl:src}} owner={owner} onClose={()=>setInfoOpen(false)}/>}</>;
}
