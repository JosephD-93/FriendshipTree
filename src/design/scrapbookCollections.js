// Derived views only: do not change original photo, location or journal records.
export function groupScrapbookPhotos(photos,subjects,minute){
 const groups=new Map(),unassigned=[],seen=new Set();
 for(const photo of photos){if(!photo||photo.private||photo.privacyVersion||photo.key==null||seen.has(photo.key))continue;seen.add(photo.key);const m=minute(photo);
 const matches=Number.isFinite(m)?subjects.filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>s.start&&s.start<=m&&m<s.end):[];
 // Prefer the activity over a surrounding venue, but never guess between overlapping activities.
 const candidates=matches.filter(s=>s.type==="event");const preferred=candidates.length?candidates:matches.filter(s=>s.type==="journey"||s.type==="food");const choices=preferred.length?preferred:matches;
 if(choices.length!==1){unassigned.push(photo);continue}const key=choices[0].key;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(photo);
 }return {groups,unassigned};
}
export function memoryCollections(notes){
 const out={Highlights:[],Favourites:[],Reviews:[],Reflections:[],Places:[],Meals:[],Journeys:[],All:[]};
 for(const [day,data] of Object.entries(notes||{}))for(const e of data?.journal||[]){if(e.private||e.privacyVersion||!e.text)continue;const row={day,entry:e};out.All.push(row);if(e.kind==="Highlight")out.Highlights.push(row);if(e.rating>=4)out.Favourites.push(row);if(e.kind==="Review")out.Reviews.push(row);if(e.kind==="Reflection")out.Reflections.push(row);for(const [prefix,name] of [["place:","Places"],["food:","Meals"],["journey:","Journeys"]])if(e.links?.some(k=>typeof k==="string"&&k.startsWith(prefix)))out[name].push(row)}
 for(const list of Object.values(out))list.sort((a,b)=>b.day.localeCompare(a.day)||String(b.entry.createdAt||"").localeCompare(String(a.entry.createdAt||"")));return out;
}
export function tripDays(start,end,max=93){if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return [];const a=Date.parse(start+"T00:00:00Z"),b=Date.parse(end+"T00:00:00Z");if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||(b-a)/86400000>=max||new Date(a).toISOString().slice(0,10)!==start||new Date(b).toISOString().slice(0,10)!==end)return [];return Array.from({length:1+(b-a)/86400000},(_,i)=>new Date(a+i*86400000).toISOString().slice(0,10))}
export const PROFILE_PHOTO_LOAD_EVENT="ft-load-profile-photos";
export const PROFILE_PHOTO_POLICY="ft_profile_photo_load_policy_v1";
export const DAILY_TOOL_KEY="ft_daily_toolkit_v1";
export function rankDailyTools(ids,pinned,usage,limit=5){const valid=[...new Set(ids)],pins=[...new Set(pinned)].filter(id=>valid.includes(id));const recent=valid.filter(id=>!pins.includes(id)).sort((a,b)=>(usage[b]?.count||0)-(usage[a]?.count||0)||(usage[b]?.last||0)-(usage[a]?.last||0));return [...pins,...recent].slice(0,Math.max(limit,pins.length))}

export function profilePhotoLoadDelay(policy){return policy==="map"?null:policy==="startup"?0:60000;}
