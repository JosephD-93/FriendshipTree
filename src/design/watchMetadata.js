import {safeWebUrl,wikidataRuntime,normaliseEpisodes} from "./watchJournalModel.js";
async function json(url){const response=await fetch(url,{signal:AbortSignal.timeout(15000),credentials:"omit"});if(!response.ok)throw Error("Search unavailable ("+response.status+"). Try again or enter details manually.");return response.json()}
const wdUrl=params=>"https://www.wikidata.org/w/api.php?"+new URLSearchParams({format:"json",origin:"*",...params});
export async function searchWatchTitles(kind,query){
 if(!query.trim())return [];
 if(kind==="series"){const rows=await json("https://api.tvmaze.com/search/shows?q="+encodeURIComponent(query));return rows.slice(0,12).map(({show:s})=>({providerId:"tvmaze:"+s.id,title:s.name,year:s.premiered?.slice(0,4)||"",runtime:s.averageRuntime||s.runtime||0,poster:safeWebUrl(s.image?.medium),source:safeWebUrl(s.url),credit:"TVmaze",description:s.type||"TV series"}))}
 const result=await json(wdUrl({action:"wbsearchentities",search:query+" film",language:"en",limit:"12",type:"item"}));
 return (result.search||[]).filter(s=>/^Q\d+$/.test(s.id)).map(s=>({providerId:"wikidata:"+s.id,title:s.label,description:s.description||"",source:"https://www.wikidata.org/wiki/"+s.id,credit:"Wikidata"}));
}
export async function completeWatchMetadata(item){
 if(!item.providerId?.startsWith("wikidata:"))return item;
 const id=item.providerId.split(":")[1];if(!/^Q\d+$/.test(id))throw Error("Invalid film reference");
 const result=await json(wdUrl({action:"wbgetentities",ids:id,props:"claims|sitelinks",sitefilter:"enwiki"})),e=result.entities?.[id];
 const date=e?.claims?.P577?.find(c=>c.rank!=="deprecated")?.mainsnak?.datavalue?.value?.time;
 const directorIds=[...new Set((e?.claims?.P57||[]).filter(c=>c.rank!=="deprecated").map(c=>c.mainsnak?.datavalue?.value?.id).filter(id=>/^Q\d+$/.test(id)))].slice(0,20);
 let director="";
 if(directorIds.length)try{const names=await json(wdUrl({action:"wbgetentities",ids:directorIds.join("|"),props:"labels",languages:"en",languagefallback:"1"}));director=directorIds.map(id=>names.entities?.[id]?.labels?.en?.value).filter(Boolean).join(", ")}catch{/* Missing optional metadata must not block title selection. */}
 // Only use the explicit film poster property; do not substitute cast photos.
 const poster=e?.claims?.P3383?.find(c=>c.rank!=="deprecated")?.mainsnak?.datavalue?.value;
 return {...item,director,runtime:wikidataRuntime(e),year:typeof date==="string"?date.match(/^\+(\d{4})/)?.[1]||"":"",poster:typeof poster==="string"?"https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(poster)+"?width=400":"",credit:poster?"Wikidata · Wikimedia Commons (see source for image licence)":"Wikidata",source:e?.sitelinks?.enwiki?.title?"https://en.wikipedia.org/wiki/"+encodeURIComponent(e.sitelinks.enwiki.title.replaceAll(" ","_")):item.source};
}
export async function watchEpisodes(providerId){if(!/^tvmaze:\d+$/.test(providerId))return [];const rows=await json("https://api.tvmaze.com/shows/"+providerId.split(":")[1]+"/episodes");return normaliseEpisodes(rows.map(r=>({season:r.season,number:r.number,name:r.name,runtime:r.runtime,image:r.image?.medium,summary:String(r.summary||"").replace(/<[^>]*>/g," ")})));}
export async function localPoster(file){
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>15*1024*1024)throw Error("Choose a JPEG, PNG or WebP image under 15 MB.");
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const ratio=Math.min(1,480/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL("image/jpeg",.85)}finally{URL.revokeObjectURL(url)}
}
