import {morningSuggestions,morningIntention,reviewContextItems} from "./dailyReview.js";
const generic={
 matters:["Make time for something that matters to me.","Choose one small priority rather than filling the whole day.","Give one person my full attention."],
 obstacle:["What might distract me from what matters?","Could tiredness or a change of plan get in the way?","Am I expecting too much from one day?"],
 response:["If plans change, I will choose a smaller next step.","If I feel rushed, I will leave some space between commitments.","If I get distracted, I will return to my chosen priority."],
 appreciate:["What small thing am I grateful for?","Who or what made today better?","What went better than I expected?"],
 feel:["When did my energy or mood change?","What emotion stood out, and what might have contributed?","When did I feel most comfortable or connected?"],
 reflect:["What happened that I want to remember?","Which choice worked well, and which did not?","What surprised me today?"],
 understand:["What might explain how today went?","What did I learn about what I need?","Was there something outside my control?"],
 align:["Did my actions reflect what matters to me?","Where did I make time for the person I want to be?","Did I act consistently with my priorities?"],
 grow:["What small change could help tomorrow?","What would I repeat, change or try next time?","Which useful lesson can I carry forward?"]
};
const visible=r=>r&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&!r.scrapped&&r.plannerStatus!=="scrapped"&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
export function questionSuggestions({day,period,field,tasks=[],events=[],goals=[],values=[],rows=[],social=[],today=day}={}){
 const examples=generic[field]||[],month=Number(day?.slice(5,7))||1,index=(month-1)%Math.max(1,examples.length),general=examples.length?[examples[index],...examples.filter((_,i)=>i!==index)].slice(0,2):[];
 const context=reviewContextItems({goals,values}),personal=[],add=(text,reason,link)=>{if(text&&!personal.some(r=>r.text===text))personal.push({text,reason,...(link?{link}:{})})};
 if(period==="morning"){
  for(const s of morningSuggestions({day,today,tasks,events,goals,values,rows,limit:10}).filter(s=>s.field===field&&s.id!=="space"))add(s.text,s.reason,s.id.startsWith("goal:")?{kind:"goal",id:s.id.slice(5)}:s.id.startsWith("value:")?{kind:"value",id:s.id.slice(6)}:null);
  if(field==="matters"&&day>=today)for(const r of social.slice(0,2))add("Consider arranging time with "+r.people.map(p=>p.label||"a friend").join(", ")+(r.activity?" for "+r.activity:"")+".","Recorded "+r.certainty+" availability; ask first");
  if(field==="obstacle"&&day>=today){const n=events.filter(e=>visible(e)&&e.startTime).length;if(n>=3)add("I have several timed commitments. What could be moved if I need space?","Calendar commitments");if(tasks.some(t=>visible(t)&&!t.done&&t.deadline&&t.deadline<=day))add("What might stop me completing my due tasks?","Outstanding deadline");}
 }else{
  const intention=morningIntention(rows,day),intent=intention?.fields.find(f=>f.key==="matters")?.value;
  if(intent&&["reflect","align","grow"].includes(field))add("How did today compare with my intention: "+intent.slice(0,180)+"?","Today's saved intention");
  const activity=events.filter(e=>visible(e)&&e.title&&!e.schoolDay&&(e.done||e.plannerStatus==="confirmed")).slice(0,2);
  if(["appreciate","feel","reflect","understand"].includes(field))for(const e of activity)add("What did I notice about "+String(e.title).slice(0,120)+"?","Recorded completed or confirmed activity");
  if(field==="align"||field==="grow"){for(const v of context.values.slice(0,2))add("How did I live my value of "+v.title+"?","Personal value",{kind:"value",id:v.id});for(const g of context.goals.slice(0,2))add("What did I do towards "+g.title+", and what could come next?","Active goal",{kind:"goal",id:g.id});}
 }
 return {generic:general,personal:personal.slice(0,5)};
}
