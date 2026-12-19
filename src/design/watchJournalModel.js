export const WATCH_EVENT="ft-watch-journal-changed";
const clean=(v,n=200)=>String(v??"").trim().slice(0,n);
export const safeWebUrl=v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?u.href:""}catch{return ""}};
export function watchTitleId(kind,title,year="",providerId=""){return providerId?kind+":"+providerId:kind+":"+clean(title).toLowerCase()+":"+clean(year,4)}
export function watchEntry(draft,previous,now=Date.now()){
 const title=clean(draft.title),kind=draft.kind==="series"?"series":"film",year=clean(draft.year,4),runtime=Number(draft.runtime)||0;
 if(!title)throw Error("Enter a title.");
 if(runtime<0||runtime>1440||!Number.isInteger(runtime))throw Error("Runtime must be in whole minutes, up to 1440.");
 const source=safeWebUrl(draft.source),poster=String(draft.poster||"");
 if(poster&&!/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(poster)&&!safeWebUrl(poster))throw Error("Choose a valid poster.");
 if(poster.length>700000)throw Error("Poster is too large.");
 const entry={id:previous?.id||watchTitleId(kind,title,year,draft.providerId),title,kind,year,director:clean(draft.director??previous?.director),runtime,source,poster,providerId:clean(draft.providerId),credit:clean(draft.credit),comments:clean(draft.comments,10000),status:["want","watching","watched"].includes(draft.status)?draft.status:"want",sessions:previous?.sessions||[],...(kind==="series"?{episodes:normaliseEpisodes(draft.episodes??previous?.episodes)}:{}),updated:now};
 if(draft.log){
  const day=clean(draft.day,10),start=clean(draft.start,5),minutes=Number(draft.minutes)||0;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!Number.isFinite(Date.parse(day+"T"+start))||day>new Date(now).toLocaleDateString("sv-SE")||!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error("Choose a valid viewing date, start time and minutes watched.");
  const episode=kind==="series"?clean(draft.episode,80):"",baseId=day+"T"+start+":"+episode;
  const matching=entry.sessions.find(s=>s.day===day&&s.start===start&&s.episode===episode);
  let id=matching?.id||baseId;
  if(!matching){let suffix=1;while(entry.sessions.some(s=>s.id===id))id=baseId+"#"+suffix++;}
  const selected=watchEpisodeSelection(entry.episodes,episode,draft.episodeCount),last=selected.at(-1);
  const row={id,day,start,minutes,episode,comment:clean(draft.sessionComment,5000),...(kind==="series"&&selected.length?{lastEpisode:last.label,episodeCount:selected.length,...(draft.useEpisodeImage&&selected[0].image?{episodeImage:selected[0].image}:{})}:{})};
  entry.sessions=[...entry.sessions.filter(s=>s.id!==id),row].sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
 }
 return entry;
}
const placeholder="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><rect width="100" height="140" rx="10" fill="#344b40"/><rect x="18" y="40" width="64" height="48" rx="5" stroke="#b5c8ba" fill="none" stroke-width="3"/><path d="M42 50L62 64L42 78Z" fill="#b5c8ba"/></svg>');
export function watchPhotos(entries,day){return entries.flatMap(e=>(e.sessions||[]).filter(s=>s.day===day).map(s=>({key:"watch:"+e.id+":"+s.id,sourceType:"watch-journal",captureDate:s.day+"T"+s.start,dataUrl:safeWebUrl(s.episodeImage)||e.poster||placeholder,displayThumbnail:safeWebUrl(s.episodeImage)||e.poster||placeholder,mediaTitle:e.title,mediaEpisode:s.episode+(s.episodeCount>1?" → "+s.lastEpisode:""),mediaMinutes:s.minutes,mediaComment:s.comment||e.comments,mediaSource:e.source,mediaCredit:e.credit})))}
export function wikidataRuntime(entity){
 const claims=entity?.claims?.P2047||[],values=claims.filter(c=>c.rank!=="deprecated").map(c=>c.mainsnak?.datavalue?.value).filter(Boolean);
 const minutes=values.map(v=>{const q=String(v.unit).split("/").at(-1),n=Number(v.amount);return q==="Q7727"?n:q==="Q11574"?n/60:q==="Q25235"?n*60:NaN}).filter(n=>n>0&&n<=1440);
 return minutes.length?Math.round(minutes[0]):0;
}

 // Derive completed timed task bars from the journal, without writing a duplicate
 // task or adding a poster to the user's personal photo database.
export function watchTaskCards(entries,day,color){
 const previous=new Date(day+"T12:00:00");previous.setDate(previous.getDate()-1);
 const prior=previous.toLocaleDateString("sv-SE");
 return entries.flatMap(entry=>(entry.sessions||[]).flatMap(session=>{
  const [h,m]=session.start.split(":").map(Number),start=h*60+m,end=start+session.minutes;
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||start>=1440||end<=start)return [];
  const first=session.day===day,continued=session.day===prior&&end>1440;
  if(!first&&!continued)return [];
  const from=first?start:0,to=first?Math.min(end,1440):Math.min(end-1440,1440);
  const photo=watchPhotos([{...entry,sessions:[session]}],session.day)[0];
  return [{id:"watch-task:"+entry.id+":"+session.id+":"+day,kind:"watch-task",start:from,end:to,title:entry.title,detail:[entry.director,entry.year,session.episode+(session.episodeCount>1?" → "+session.lastEpisode:"")].filter(Boolean).join(" · "),durationLabel:"("+Math.round(session.minutes/10)*10+")",continuation:continued?"Continued":end>1440?"Continues tomorrow":"",color,completed:true,dimensionId:"rest",watchEntry:entry,watchSession:session,watchPoster:photo}];
 }));
}

// URL posters only; embedded images stay local pending a Wi-Fi media exchange.
export function watchSyncRows(rows){return rows.map(r=>({...r,poster:safeWebUrl(r.poster)})).sort((a,b)=>String(a.id).localeCompare(String(b.id)));}
export function validateWatchSyncRows(rows){for(const r of rows){if(!r||typeof r.id!=="string"||!r.id||typeof r.title!=="string"||!r.title.trim()||!["film","series"].includes(r.kind)||!Array.isArray(r.sessions)||typeof r.poster!=="string"||r.poster&&!safeWebUrl(r.poster)||r.sessions.some(s=>!s||typeof s.id!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s.day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.start)||!Number.isInteger(s.minutes)||s.minutes<1||s.minutes>1440))throw Error("Invalid watch journal record");}return rows;}
export function restoreWatchPoster(row,previous){return {...row,poster:row.poster||(/^data:image\/(?:jpeg|png|webp);base64,/i.test(previous?.poster||"")?previous.poster:"")};}

 // Numbered regular episodes only; specials are not assumed to be part of the sequence.
export function episodePosition(label){const match=String(label||"").match(/^S(\d+)\s*E(\d+)/i);return match?{season:Number(match[1]),number:Number(match[2])}:null;}
export function normaliseEpisodes(rows){const seen=new Set();return (Array.isArray(rows)?rows:[]).flatMap(r=>{
 const season=Number(r.season),number=Number(r.number);if(!Number.isInteger(season)||season<1||!Number.isInteger(number)||number<1)return [];
 const key=season+":"+number;if(seen.has(key))return [];seen.add(key);
 const name=clean(r.name,180),runtime=Number(r.runtime);return [{season,number,name,label:"S"+season+" E"+number+(name?" · "+name:""),runtime:Number.isInteger(runtime)&&runtime>0&&runtime<=1440?runtime:0,image:safeWebUrl(r.image),summary:clean(r.summary,4000)}];
 }).sort((a,b)=>a.season-b.season||a.number-b.number).slice(0,3000);}
export function nextWatchEpisode(entry,rows=entry?.episodes||[]){
 const episodes=normaliseEpisodes(rows),sessions=[...(entry?.sessions||[])].sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
 const last=sessions.map(s=>episodePosition(s.lastEpisode||s.episode)).filter(Boolean).at(-1);
 if(!last)return {episode:episodes[0]||{season:1,number:1,label:"S1 E1",runtime:0},finished:false};
 const next=episodes.find(e=>e.season>last.season||e.season===last.season&&e.number>last.number);
 if(next)return {episode:next,finished:false};
 if(episodes.some(e=>e.season===last.season&&e.number===last.number))return {episode:null,finished:true};
 return {episode:{season:last.season,number:last.number+1,label:"S"+last.season+" E"+(last.number+1),runtime:0},finished:false};
}
export function watchEpisodeSelection(rows,label,count=1){
 const episodes=normaliseEpisodes(rows),pos=episodePosition(label),index=episodes.findIndex(e=>e.season===pos?.season&&e.number===pos?.number);
 if(index<0)return [];
 return episodes.slice(index,index+Math.max(1,Math.min(100,Math.trunc(Number(count)||1))));
}

 // Edit the existing journal record atomically. Keep its identity when the time or
 // episode changes, so the calendar and sync do not see a second viewing.
export function editWatchSession(entry,sessionId,changes,now=Date.now()){
 const previous=entry?.sessions?.find(s=>s.id===sessionId);
 if(!previous)throw Error("This viewing no longer exists. Reopen the calendar.");
 const episodes=normaliseEpisodes(changes.episodes??entry.episodes);
 const draft={...entry,episodes,log:true,day:changes.day??previous.day,start:changes.start??previous.start,minutes:changes.minutes??previous.minutes,episode:changes.episode??previous.episode,episodeCount:changes.episodeCount??previous.episodeCount??1,useEpisodeImage:changes.useEpisodeImage??Boolean(previous.episodeImage),sessionComment:changes.sessionComment??previous.comment};
 if(entry.kind==="series"&&!String(draft.episode||"").trim())throw Error("Enter the season and episode.");
 const candidate=watchEntry(draft,{...entry,sessions:[]},now),row=candidate.sessions[0];
 if(entry.sessions.some(s=>s.id!==sessionId&&s.day===row.day&&s.start===row.start&&s.episode===row.episode))throw Error("A matching viewing already exists.");
 // Preserve offline multi-episode records if the episode selection has not changed.
 if(entry.kind==="series"&&!watchEpisodeSelection(episodes,draft.episode).length&&draft.episode===previous.episode&&Number(draft.episodeCount)===(previous.episodeCount??1)){
  if(previous.lastEpisode)row.lastEpisode=previous.lastEpisode;
  if(previous.episodeCount)row.episodeCount=previous.episodeCount;
  if(draft.useEpisodeImage&&previous.episodeImage)row.episodeImage=previous.episodeImage;
 }
 return {...entry,...(entry.kind==="series"?{episodes}:{}),updated:now,sessions:entry.sessions.map(s=>s.id===sessionId?{...row,id:sessionId}:s).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start))};
}

 // Reserve the largest possible landscape thumbnail in the lane allocator,
 // without changing the actual viewing start/end or the timed activity height.
export function watchVisualBounds(card,at,cut=0,gridHeight=Infinity){
 const visualStart=at(Math.max(cut,card.start)),visualEnd=at(card.end);
 if(card.kind!=="watch-task")return {visualStart,visualEnd,posterShift:0};
 const top=visualStart+1,barHeight=Math.max(18,visualEnd-visualStart-2),centre=top+barHeight/2;
 const posterHeight=132*9/16,half=posterHeight/2;
 const anchor=Math.max(half,Math.min(gridHeight-half,centre));
 return {visualStart:Math.min(visualStart,anchor-half),visualEnd:Math.max(visualEnd,top+barHeight,anchor+half),posterShift:anchor-centre};
}
