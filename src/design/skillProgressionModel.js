import {muscleProfile,muscleNameKey,GROUP_BY_ID} from "./muscleTrainingModel.js";
import {isPracticeSet} from "./setEffortModel.js";
import {GRADE_SYSTEMS} from "./exerciseJournal.js";
export const SKILL_REVIEW_KEY="ft_skill_progression_reviews_v1";
export const SKILL_FAMILIES=[["pull","Pull & grip"],["push","Push & dips"],["balance","Handstand"],["lever","Levers"],["planche","Planche"],["core","Core & compression"],["legs","Legs"],["strength","Loaded strength"],["olympic","Olympic lifts"],["climb","Climbing"],["mobility","Mobility"]];
const n=(id,family,name,level,prerequisites=[],metric="reps",target=8,exercise=name,extra={})=>({id,family,name,level,prerequisites,metric,target,exercise,...extra});
// Original, conservative practice milestones. The edges are suggested preparation,
// not validated prerequisites, difficulty rankings or clearance to attempt a skill.
export const SKILL_NODES=[
 n("hang","pull","Dead Hang",1,[],"seconds",20),
 n("scap-pull","pull","Scapular Pull-up",2,["hang"],"reps",6),
 n("row","pull","Inverted Row",1,[],"reps",8),
 n("pull","pull","Pull-up",3,["scap-pull","row"],"reps",5),
 n("chin","pull","Chin-up",3,["scap-pull","row"],"reps",5),
 n("high-pull","pull","Chest-to-bar Pull-up",4,["pull"],"reps",3),
 n("archer-pull","pull","Archer Pull-up",5,["pull"],"reps",3),
 n("one-pull","pull","One-arm Pull-up",6,["archer-pull"],"reps",1),
 n("muscle-up","pull","Muscle-up",5,["high-pull","straight-dip"],"reps",1),
 n("towel","pull","Towel Hang",3,["hang"],"seconds",15),
 n("wall-push","push","Wall Push-up",1,[],"reps",10),
 n("incline","push","Incline Push-up",2,["wall-push"],"reps",10),
 n("knee","push","Knee Push-up",2,["wall-push"],"reps",10),
 n("push","push","Push-up",3,["incline"],"reps",8),
 n("diamond","push","Diamond Push-up",4,["push"],"reps",6),
 n("archer-push","push","Archer Push-up",4,["push"],"reps",4),
 n("one-push","push","One-arm Push-up",6,["archer-push"],"reps",1),
 n("support","push","Support Hold",2,[],"seconds",20),
 n("dip","push","Parallel-bar Dip",3,["support","push"],"reps",5),
 n("straight-dip","push","Straight-bar Dip",4,["dip"],"reps",5),
 n("ring-support","push","Ring Support Hold",4,["support"],"seconds",15),
 n("ring-dip","push","Ring Dip",5,["ring-support","dip"],"reps",3),
 n("pike","balance","Pike Push-up",2,["push"],"reps",6),
 n("elevated-pike","balance","Elevated Pike Push-up",3,["pike"],"reps",5),
 n("wall-hand","balance","Wall Handstand",3,["pike","overhead-mobility"],"seconds",20),
 n("hand","balance","Handstand",4,["wall-hand"],"seconds",10),
 n("wall-hspu","balance","Wall Handstand Push-up",5,["wall-hand","elevated-pike"],"reps",3),
 n("hspu","balance","Handstand Push-up",6,["hand","wall-hspu"],"reps",1),
 n("hollow","core","Hollow Hold",1,[],"seconds",20),
 n("plank","core","Plank",1,[],"seconds",30),
 n("knee-raise","core","Hanging Knee Raise",2,["hang","hollow"],"reps",8),
 n("leg-raise","core","Hanging Leg Raise",3,["knee-raise"],"reps",6),
 n("toes","core","Toes-to-bar",4,["leg-raise"],"reps",5),
 n("tuck-l","core","Tuck L-sit",2,["support","hollow"],"seconds",15),
 n("l-sit","core","L-sit",3,["tuck-l"],"seconds",10),
 n("v-sit","core","V-sit",5,["l-sit","pike-mobility"],"seconds",5),
 n("tuck-front","lever","Tuck Front Lever",3,["scap-pull","hollow"],"seconds",10),
 n("adv-front","lever","Advanced Tuck Front Lever",4,["tuck-front"],"seconds",8),
 n("straddle-front","lever","Straddle Front Lever",5,["adv-front"],"seconds",6),
 n("front","lever","Front Lever",6,["straddle-front"],"seconds",5),
 n("tuck-back","lever","Tuck Back Lever",3,["hang","shoulder-extension"],"seconds",8),
 n("back","lever","Back Lever",5,["tuck-back"],"seconds",5),
 n("frog","planche","Frog Stand",2,["plank","wrist-mobility"],"seconds",15),
 n("pseudo","planche","Pseudo Planche Push-up",3,["push"],"reps",5),
 n("tuck-planche","planche","Tuck Planche",4,["frog","pseudo"],"seconds",8),
 n("adv-planche","planche","Advanced Tuck Planche",5,["tuck-planche"],"seconds",6),
 n("straddle-planche","planche","Straddle Planche",6,["adv-planche"],"seconds",5),
 n("planche","planche","Planche",7,["straddle-planche"],"seconds",5),
 n("squat","legs","Bodyweight Squat",1,[],"reps",12),
 n("split-squat","legs","Bodyweight Split Squat",2,["squat"],"reps",8),
 n("step","legs","Bodyweight Step-up",2,["squat"],"reps",8),
 n("pistol","legs","Pistol Squat",4,["split-squat","step","ankle-mobility"],"reps",3),
 n("shrimp","legs","Shrimp Squat",4,["split-squat"],"reps",3),
 n("goblet","strength","Goblet Squat",2,["squat"],"technique",null),
 n("bar-squat","strength","Squat (Barbell)",3,["goblet"],"technique",null),
 n("front-squat","strength","Front Squat",4,["bar-squat"],"technique",null),
 n("db-hinge","strength","Dumbbell Romanian Deadlift",2,[],"technique",null),
 n("deadlift","strength","Deadlift (Barbell)",3,["db-hinge"],"technique",null),
 n("db-bench","strength","Bench Press (Dumbbell)",2,["push"],"technique",null),
 n("bar-bench","strength","Bench Press (Barbell)",3,["db-bench"],"technique",null),
 n("overhead-press","strength","Overhead Press (Barbell)",3,["overhead-mobility"],"technique",null),
 n("clean-pull","olympic","Clean Pull",3,["deadlift"],"technique",null),
 n("hang-clean","olympic","Hang Power Clean",4,["clean-pull","front-squat"],"technique",null),
 n("clean","olympic","Clean",5,["hang-clean"],"technique",null),
 n("jerk","olympic","Split Jerk",4,["overhead-press"],"technique",null),
 n("cj","olympic","Clean and Jerk",6,["clean","jerk"],"technique",null),
 n("snatch-pull","olympic","Snatch Pull",3,["deadlift"],"technique",null),
 n("oh-squat","olympic","Overhead Squat",3,["overhead-mobility","ankle-mobility"],"technique",null),
 n("hang-snatch","olympic","Hang Power Snatch",4,["snatch-pull","oh-squat"],"technique",null),
 n("snatch","olympic","Snatch",6,["hang-snatch"],"technique",null),
 n("climb-v0","climb","Boulder V0",1,[],"grade","V0",null,{system:"V"}),
 n("climb-v2","climb","Boulder V2",2,["climb-v0"],"grade","V2",null,{system:"V"}),
 n("climb-v4","climb","Boulder V4",3,["climb-v2"],"grade","V4",null,{system:"V"}),
 n("climb-v6","climb","Boulder V6",4,["climb-v4"],"grade","V6",null,{system:"V"}),
 n("climb-f5","climb","Font 5",1,[],"grade","5",null,{system:"Font"}),
 n("climb-f6a","climb","Font 6A",2,["climb-f5"],"grade","6A",null,{system:"Font"}),
 n("climb-f6c","climb","Font 6C",3,["climb-f6a"],"grade","6C",null,{system:"Font"}),
 n("climb-f7a","climb","Font 7A",4,["climb-f6c"],"grade","7A",null,{system:"Font"}),
 n("rope5","climb","Rope 5",1,[],"grade","5",null,{system:"French"}),
 n("rope6a","climb","Rope 6a",2,["rope5"],"grade","6a",null,{system:"French"}),
 n("rope6c","climb","Rope 6c",3,["rope6a"],"grade","6c",null,{system:"French"}),
 n("rope7a","climb","Rope 7a",4,["rope6c"],"grade","7a",null,{system:"French"}),
 n("wrist-mobility","mobility","Comfortable wrist extension",1,[],"review",null,null,{guidance:"Review comfortable weight-bearing wrist range; do not force painful positions."}),
 n("overhead-mobility","mobility","Comfortable overhead reach",1,[],"review",null,null,{guidance:"Review comfortable overhead reach without forcing the shoulder or compensating through the back."}),
 n("ankle-mobility","mobility","Comfortable ankle dorsiflexion",1,[],"review",null,null,{guidance:"Review comfortable knee-over-toe range with heel down."}),
 n("shoulder-extension","mobility","Comfortable shoulder extension",2,[],"review",null,null,{guidance:"Review gentle shoulder extension with appropriate guidance; avoid forced end range."}),
 n("pike-mobility","mobility","Comfortable pike compression",2,[],"review",null,null,{guidance:"Review active hip flexion and comfortable hamstring range; do not force a stretch."})
];
export const SKILL_BY_ID=new Map(SKILL_NODES.map(n=>[n.id,n]));
export function skillAncestors(id){const found=new Set(),walk=k=>{for(const p of SKILL_BY_ID.get(k)?.prerequisites||[]){if(found.has(p))continue;found.add(p);walk(p);}};walk(id);return [...found];}
export function skillScope(family){const own=SKILL_NODES.filter(n=>n.family===family),ids=new Set(own.flatMap(n=>[n.id,...skillAncestors(n.id)]));return SKILL_NODES.filter(n=>ids.has(n.id));}
const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
export function readSkillReviews(storage=globalThis.localStorage){try{const raw=JSON.parse(storage?.getItem(SKILL_REVIEW_KEY)||"{}");return Object.fromEntries(Object.entries(raw).filter(([id,v])=>SKILL_BY_ID.has(id)&&validDay(v?.day)));}catch{return {}}}
export function saveSkillReview(id,day,checked,storage=globalThis.localStorage){if(!SKILL_BY_ID.has(id)||!validDay(day))throw Error("Invalid skill review");const old=readSkillReviews(storage);if(checked)old[id]={day};else delete old[id];storage.setItem(SKILL_REVIEW_KEY,JSON.stringify(old));return old;}
const canonical=s=>muscleNameKey(muscleProfile(s)?.name||s);
export function skillProgress(rows=[],reviews={},day="9999-12-31",now=Date.now()){
 const valid=rows.filter(r=>r&&validDay(r.day)&&r.day<=day&&Number.isFinite(Date.parse(r.createdAt))&&Date.parse(r.createdAt)<=now&&!r.private&&!r.privacyVersion);
 const byId=new Map();
 for(const n of SKILL_NODES){
  const days=new Set(),logged=new Set();let best=null;const grades=GRADE_SYSTEMS[n.system]||[];
  for(const r of valid){
   if(n.metric==="grade"){if(r.type!=="climb"||r.system!==n.system||r.outcome!=="sent"||!grades.includes(r.grade))continue;logged.add(r.day);const rank=grades.indexOf(r.grade);if(best===null||rank>grades.indexOf(best))best=r.grade;if(rank>=grades.indexOf(n.target))days.add(r.day);continue;}
   if(!n.exercise||r.type!=="strength"||canonical(r.name)!==canonical(n.exercise)||isPracticeSet(r))continue;
   if(n.metric==="technique"){logged.add(r.day);continue;}
   if(r.loadType!=="bodyweight")continue;
   const v=n.metric==="seconds"?r.holdSeconds:r.reps;if(!Number.isInteger(v)||v<=0)continue;
   logged.add(r.day);best=best===null?v:Math.max(best,v);if(v>=n.target)days.add(r.day);
  }
  const manual=validDay(reviews[n.id]?.day)&&reviews[n.id].day<=day;
  const achieved=days.size>=2||manual;
  byId.set(n.id,{id:n.id,best,loggedDays:logged.size,qualifyingDays:days.size,manual,achieved,status:achieved?"achieved":logged.size?"training":"unrecorded"});
 }
 for(const n of SKILL_NODES){const p=byId.get(n.id),missing=n.prerequisites.filter(id=>!byId.get(id)?.achieved);p.missing=missing;if(!p.achieved&&!p.loggedDays)p.status=missing.length?"unrecorded":"ready";}
 return byId;
}
export function skillPracticeOptions(id,progress,equipment=[]){
 const ids=[...skillAncestors(id),id],allowed=n=>!n.exercise||!equipment.length||equipment.includes(muscleProfile(n.exercise)?.equipment);
 const list=ids.map(id=>SKILL_BY_ID.get(id)).filter(n=>n&&allowed(n)&&!progress.get(n.id)?.achieved);
 return list.sort((a,b)=>Number(!!progress.get(a.id)?.missing.length)-Number(!!progress.get(b.id)?.missing.length)||a.level-b.level||a.name.localeCompare(b.name));
}
export function skillMuscles(node){const profile=muscleProfile(node?.exercise);return Object.entries(profile?.roles||{}).filter(([,role])=>role>=3).sort((a,b)=>b[1]-a[1]).map(([id,role])=>({id,label:GROUP_BY_ID.get(id)?.label||id,role}));}
export function skillTargetLabel(node){return node.metric==="seconds"?node.target+" s controlled hold":node.metric==="reps"?node.target+" controlled reps":node.metric==="grade"?node.target+" send ("+node.system+")":node.metric==="technique"?"Technique review; no fixed load target":"Comfortable range review";}
export function skillGraphLayout(nodes){const groups=new Map();for(const n of nodes){const depth=(id,seen=new Set())=>seen.has(id)?1:1+Math.max(0,...(SKILL_BY_ID.get(id)?.prerequisites||[]).map(p=>depth(p,new Set([...seen,id]))));const level=depth(n.id);groups.set(level,[...(groups.get(level)||[]),n]);}const width=Math.max(320,...[...groups.values()].map(a=>a.length*146+16)),positions=new Map();for(const [level,group] of groups){const offset=(width-group.length*146)/2;group.forEach((n,i)=>positions.set(n.id,{x:offset+i*146+4,y:(level-1)*84+10,w:138,h:62}));}return {width,height:Math.max(1,...groups.keys())*84+8,positions};}
