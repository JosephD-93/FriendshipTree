export const CONVERSATION_APPS={"com.whatsapp":"WhatsApp","com.facebook.orca":"Messenger","com.google.android.apps.messaging":"Google Messages","com.instagram.android":"Instagram"};
const WINDOW=30*60000;
export function conversationAlreadyLogged(log=[],session){
 if(session.kind==="call")return log.some(e=>e.evidenceId===session.id&&e.type!=="message"); // message evidence never covers an internet call
 return log.some(e=>e.type==="message"&&(e.evidenceId===session.id||Number.isFinite(e.ts)&&e.ts>=session.start-WINDOW&&e.ts<=session.end+WINDOW));
}
export function conversationReview(status,personId,log=[]){
 const links=status?.links||{},sessions=(status?.sessions||[]).filter(s=>!s.dismissed&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>=s.start&&Object.hasOwn(CONVERSATION_APPS,s.app));
 const unknown=new Map();
 for(const s of sessions)if(!links[s.identity])unknown.set(s.identity,s);
 const linked=sessions.filter(s=>links[s.identity]===personId).sort((a,b)=>b.start-a.start).map(s=>({...s,logged:conversationAlreadyLogged(log,s)}));
 return {unknown:[...unknown.values()].sort((a,b)=>b.end-a.end),linked};
}
