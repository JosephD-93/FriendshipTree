// Monthly labels are display-only. No event title, notes or times are modified.
export const SHORT_TITLE_KEY="ft_event_short_titles_v1",SHORT_TITLE_EVENT="ft-event-short-titles-changed";
const clean=value=>String(value??"").trim().replace(/\s+/g," ");
function withoutClock(value){
 return clean(value).replace(/\b(?:is\s+)?at\s+\d{1,2}(?::[0-5]\d)?(?:\s*(?:am|pm))?(?=\s|$|[.,;])/gi,"")
 .replace(/\b\d{1,2}(?::[0-5]\d)\s*(?:am|pm)?\b|\b\d{1,2}\s*(?:am|pm)\b/gi,"").replace(/\s+/g," ").replace(/^[\s,;·–—-]+|[\s,;·–—-]+$/g,"").trim();
}
export function shortTitleKey(title){return withoutClock(title).toLocaleLowerCase("en-GB").replace(/[’']/g,"'").replace(/[^\p{L}\p{N}]+/gu," ").trim();}
export function readShortTitles(storage){
 try{const parsed=JSON.parse(storage.getItem(SHORT_TITLE_KEY)||"[]");return Array.isArray(parsed)?parsed.filter(x=>typeof x?.key==="string"&&typeof x?.label==="string"&&x.key&&x.label):[]}catch{return []}
}
export function rememberShortTitle(storage,title,label){
 const key=shortTitleKey(title),value=clean(label).slice(0,80);if(!key)throw Error("Enter an event name first.");
 const previous=readShortTitles(storage),next=previous.filter(x=>x.key!==key);
 if(value)next.push({key,label:value});
 storage.setItem(SHORT_TITLE_KEY,JSON.stringify(next.slice(-1000)));return next;
}
const known=[
 [/\b(?:trading\s+)?card\s+(?:show|convention)\b/i,"Card Show"],
 [/\bpassport\s+(?:trip|appointment|renewal)\b/i,null],
 [/\b(?:physio(?:therapy)?)(?:\s+appointment)?\b/i,"Physio"],
 [/\b(?:gym)(?:\s+session)?\b/i,"Gym"],
 [/\b(?:dentist|dental\s+appointment)\b/i,"Dentist"],
 [/\bcarvery\b/i,"Carvery"],[/\bbuffet\b/i,"Buffet"],
 [/\b(?:chess|paddle|padel|swimming|cycling|running|walking|yoga|pilates)\b/i,null]
];
export function monthlyEventTitle(event,preferences=[]){
 const original=clean(event?.title||event?.summary||"Event"),manual=clean(event?.shortTitle);
 if(manual)return manual;
 const key=shortTitleKey(original),saved=preferences.find(x=>x.key===key);
 if(saved)return saved.label;
 let text=withoutClock(original)||original;
 // Preserve uncertainty, cancellations and multiple independent activities.
 if(/\b(?:cancel(?:led|ed)?|not|maybe|tentative|rescheduled|postponed)\b|\s(?:and|&|\+)\s/i.test(text))return text;
 text=text.replace(/\b(?:is\s+)?(?:scheduled\s+)?(?:for|at)\s*$/i,"").trim();
 // If the title is already concise, keep its specific information.
 if(text.length<=18)return text;
 for(const [pattern,label] of known){
  const match=text.match(pattern);if(!match)continue;
  // Preserve named participants, e.g. "Gym with Alex".
  const companion=text.match(/\bwith\s+(.+?)(?=\s+(?:at|after|before|in)\b|$)/i);
  const phrase=label||match[0].replace(/\b\w/g,c=>c.toUpperCase());
  if(companion)return phrase+" · "+clean(companion[1]);
  return phrase;
 }
 // Keep unfamiliar names and descriptions, only remove explicit filler.
 return text.replace(/^(?:go(?:ing)?\s+to|attend(?:ing)?|remember\s+to)\s+/i,"").replace(/\s+(?:is\s+scheduled|as\s+usual)$/i,"").trim()||original;
}
