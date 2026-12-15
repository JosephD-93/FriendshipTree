// Deterministic, on-device suggestions from previously confirmed contributions.
// Suggestions are never silently saved as actual experiences.
export const activitySignature=title=>String(title||"").toLocaleLowerCase().normalize("NFKC").replace(/[^a-z0-9]+/g," ").trim();
export function suggestContributions({title,records=[],excludeId=null,minExamples=2}={}){
 const signature=activitySignature(title);
 if(!signature)return {};
 const examples=records.filter(record=>record&&record.id!==excludeId&&record.id?.startsWith("calendar:")&&activitySignature(record.activityTitle)===signature&&record.contributions&&typeof record.contributions==="object");
 if(examples.length<minExamples)return {};
 const areas=new Set(examples.flatMap(record=>Object.keys(record.contributions)));
 return Object.fromEntries([...areas].map(area=>{
  const values=examples.map(record=>record.contributions[area]).filter(value=>Number.isInteger(value)&&value>=1&&value<=3);
  if(values.length<minExamples)return null;
  const counts=[1,2,3].map(value=>values.filter(x=>x===value).length);
  const max=Math.max(...counts);
  // A tie is uncertain: don't imply the activity always has a fixed contribution.
  if(counts.filter(x=>x===max).length>1)return null;
  return [area,{level:counts.indexOf(max)+1,examples:values.length}];
 }).filter(Boolean));
}
