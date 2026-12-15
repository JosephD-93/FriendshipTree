import {contactContext} from "./relationshipContactContext.js";
import {confirmedContactDays} from "./confirmedRelationshipContact.js";
// One row per check-in; each channel is counted separately and may overlap.
export function relationshipContactTimeline({personId,checkins=[],imported=[],interactionLog=[],events=[]}={}){
 const messages=contactContext(imported,personId,checkins);
 const confirmed=confirmedContactDays({personId,interactionLog,events,checkins});
 const byMessage=new Map(messages.map(row=>[row.id,row])),byConfirmed=new Map(confirmed.map(row=>[row.id,row]));
 return confirmed.map(row=>({
  id:row.id,date:row.date,
  messages:byMessage.get(row.id)?.hasImportedHistory?byMessage.get(row.id).daysWithMessages:null,
  logged:byConfirmed.get(row.id)?.loggedDays??0,
  activities:byConfirmed.get(row.id)?.activityDays??0,
  windowDays:row.windowDays
 }));
}
export function visibleContactChannels(filters){
 return ["messages","logged","activities"].filter(key=>filters?.[key]!==false);
}
