export function activityDateSelection(draft,extended,field,date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return {patch:{},next:field};
 if(!extended)return {patch:{date,endDate:date},next:""};
 if(field==="start")return {patch:{date,endDate:draft.endDate&&draft.endDate>=date?draft.endDate:date},next:"end"};
 const [start,end]=[draft.date,date].sort();
 return {patch:{date:start,endDate:end},next:"end"};
}
