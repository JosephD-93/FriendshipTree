import {activitySignature,suggestContributions} from "./contributionLearning.js";
import {reflectionTopics} from "./reflectionEngine.js";
const TOPIC_BY_AREA={social:"connection",health:"effort",growth:"growth",knowledge:"growth",mind:"growth",purpose:"meaning",rest:"recovery",creativity:"recovery"};
export function unusualContributionPrompts({records=[],area=null,history=[],now=Date.now(),limit=2}={}){
 const candidates=[];
 for(const record of records){
  if(!record?.id?.startsWith("calendar:")||!record.activityTitle||!record.updatedAt||!record.contributions)continue;
  const at=Date.parse(record.updatedAt);
  if(!Number.isFinite(at)||at>now||now-at>14*86400000)continue;
  const typical=suggestContributions({title:record.activityTitle,records,excludeId:record.id});
  for(const [dimension,actual] of Object.entries(record.contributions)){
   if(area&&area!==dimension)continue;
   const expected=typical[dimension]?.level;
   if(!Number.isInteger(expected)||!Number.isInteger(actual)||Math.abs(actual-expected)<1)continue;
   const topic=reflectionTopics.find(t=>t.id===TOPIC_BY_AREA[dimension]);
   if(!topic)continue;
   if(history.some(h=>h.activityId===record.id&&h.area===dimension))continue;
   const direction=actual<expected?"less":"more";
   candidates.push({...topic,id:"activity:"+record.id+":"+dimension,topicId:topic.id,area:dimension,activityId:record.id,question:`You rated "${record.activityTitle}" ${direction} positively for ${dimension} than usual. What felt different this time?`,score:Math.abs(actual-expected)*10+at/1e13});
  }
 }
 return candidates.sort((a,b)=>b.score-a.score).slice(0,limit);
}
