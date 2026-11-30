export function eventPeople(nodes){
  return (nodes||[]).filter(n=>n?.id&&n.id!=="me"&&(!n.type||n.type==="friend")&&typeof n.label==="string"&&n.label.trim()).sort((a,b)=>a.label.localeCompare(b.label,"en-GB",{sensitivity:"base"})||a.id.localeCompare(b.id));
}
export function eventError(draft){
  if(!draft.title?.trim())return "Enter an event title.";
  const time=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  if(!time(draft.startTime)||!time(draft.endTime))return "Choose a start and end time.";
  if(draft.endTime<=draft.startTime)return "End time must be after start time.";
  return "";
}
export function eventColourChoices(palette,existing){
  return [...new Set([...(palette?[palette.routine,palette.work,palette.social,palette.health]:[]),...existing])];
}
