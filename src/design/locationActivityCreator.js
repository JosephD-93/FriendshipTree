import {makeTaskTemplate,readTemplates,saveTemplates} from "./eventTemplates.js";
import {readRoutines,saveRoutines,validRoutine} from "./taskRoutines.js";
import {validateLocationConditions} from "./locationConditions.js";
import {calendarDateKey} from "./calendarWeek.js";
export function makeLocationActivity(form,place,id,today=calendarDateKey(new Date())){
 if(!place?.id||place.status!=="recognised")throw Error("Save the recognised place first.");
 if(!["task","routine","event"].includes(form.kind))throw Error("Choose an activity type.");
 const template=makeTaskTemplate({text:form.title,durationMinutes:form.durationMinutes,time:"",placeId:place.id,dimensionId:form.dimensionId||place.dimensionId,color:form.color,notes:form.notes,location:place.name},id);
 if(form.conditions)template.detection={...template.detection,conditions:validateLocationConditions(form.conditions)};
 template.locationCreatedAt=new Date().toISOString();
 if(form.kind==="event")return {template:{...template,kind:"event",locationTriggered:true},routine:null};
 if(form.kind==="task")return {template,routine:null};
 const routine={id:"routine:"+id,title:template.title,templateId:id,mode:"weekly",count:Number(form.count),startDay:today,time:"",durationMinutes:template.durationMinutes,dimensionId:template.dimensionId,notes:template.notes};
 if(!validRoutine(routine))throw Error("Enter a weekly target between 1 and 30.");
 return {template:{...template,routineId:routine.id},routine};
}
export function saveLocationActivity(storage,form,place,id,today){
 const result=makeLocationActivity(form,place,id,today),templates=readTemplates(storage),routines=result.routine?readRoutines(storage):null;
 if(templates.some(t=>t.id===id))throw Error("Activity already exists.");
 if(result.routine){saveRoutines(storage,[...routines,result.routine]);try{saveTemplates(storage,[...templates,result.template])}catch(e){saveRoutines(storage,routines);throw e}}
 else saveTemplates(storage,[...templates,result.template]);
 return result;
}
