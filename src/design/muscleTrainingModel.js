import {validHoldSeconds} from "./calisthenicsModel.js";
import {OLYMPIC_LIFTS,OLYMPIC_ALIASES} from "./olympicWeightlifting.js";
import {variantProfile} from "./exerciseVariants.js";
import {effortBand,isPracticeSet,includeTrainingSet} from "./setEffortModel.js";
// Version 1: anatomical roles, not measured EMG or personal muscle activation.
// References: https://openstax.org/books/anatomy-and-physiology-2e/pages/11-chapter-review
// https://www.acefitness.org/resources/everyone/exercise-library/
// Direct / indirect fractional set method: https://pubmed.ncbi.nlm.nih.gov/41343037/
// Individual exercise/head mappings are curated starting estimates, not study-derived coefficients.
export const MUSCLE_GROUPS=[
 ["chest","Chest",[["pecClav","Pectoralis major · clavicular head"],["pecStern","Pectoralis major · sternocostal head"],["pecMinor","Pectoralis minor · deep"]]],
 ["back","Back",[["lats","Latissimus dorsi"],["teresMajor","Teres major"],["trapUpper","Trapezius · upper"],["trapMiddle","Trapezius · middle"],["trapLower","Trapezius · lower"],["rhomboids","Rhomboids · deeper"],["erectors","Erector spinae"],["multifidus","Multifidus · deep"]]],
 ["shoulders","Shoulders",[["deltFront","Anterior deltoid"],["deltSide","Lateral deltoid"],["deltRear","Posterior deltoid"],["supra","Supraspinatus · deep"],["infra","Infraspinatus"],["teresMinor","Teres minor"],["subscap","Subscapularis · deep"]]],
 ["biceps","Elbow flexors",[["biLong","Biceps brachii · long head"],["biShort","Biceps brachii · short head"],["brachialis","Brachialis · deep"],["brachioradialis","Brachioradialis"]]],
 ["triceps","Triceps",[["triLong","Long head"],["triLateral","Lateral head"],["triMedial","Medial head · deeper"]]],
 ["forearms","Forearms / grip",[["grip","Finger flexors"],["wristFlex","Wrist flexors"],["wristExt","Wrist extensors"]]],
 ["core","Core",[["rectus","Rectus abdominis"],["oblique","External oblique"],["internalOblique","Internal oblique · deep"],["transverse","Transversus abdominis · deep"],["serratus","Serratus anterior"]]],
 ["glutes","Glutes",[["gluteMax","Gluteus maximus"],["gluteMed","Gluteus medius"],["gluteMin","Gluteus minimus · deep"]]],
 ["quads","Quadriceps",[["rectFem","Rectus femoris"],["vastLat","Vastus lateralis"],["vastMed","Vastus medialis"],["vastInt","Vastus intermedius · deep"]]],
 ["hamstrings","Hamstrings",[["bfLong","Biceps femoris · long head"],["bfShort","Biceps femoris · short head"],["semiT","Semitendinosus"],["semiM","Semimembranosus · deeper"]]],
 ["adductors","Adductors",[["addLong","Adductor longus"],["addMagnus","Adductor magnus"],["addBrevis","Adductor brevis · deep"],["gracilis","Gracilis"]]],
 ["hipFlexors","Hip flexors",[["iliopsoas","Iliopsoas · deep"],["sartorius","Sartorius"]]],
 ["calves","Calves",[["gastMed","Gastrocnemius · medial head"],["gastLat","Gastrocnemius · lateral head"],["soleus","Soleus · deeper"]]],
 ["shin","Shins",[["tibAnt","Tibialis anterior"]]]
];
export const GROUP_BY_ID=new Map(MUSCLE_GROUPS.map(([id,label,heads])=>[id,{id,label,heads}]));
const HEAD_GROUP=new Map(MUSCLE_GROUPS.flatMap(([id,,heads])=>heads.map(([h])=>[h,id])));
export const MUSCLE_COLOURS=["#788491","#f5f1ee","#f7e8a5","#f6b477","#e65a61","#831c53"];
export const ROLE_LABELS=["Not mapped","Very low","Low","Moderate","High","Very high"];
const parse=s=>Object.fromEntries(s.trim().split(/\s+/).filter(Boolean).map(v=>{const [id,n]=v.split(":");return [id,Number(n)]}));
const catalog=[],aliases=new Map();
export const muscleNameKey=n=>String(n||"").trim().toLowerCase().replace(/[\u2010-\u2015]/g,"-").replace(/\s+/g," ");
// Qualitative anatomy audit: include meaningful assisting and stabilising heads,
// but do not promote bracing to direct hypertrophy work.
const groupHeads={chest:["pecClav","pecStern"],back:["erectors"],shoulders:["deltFront"],biceps:["biLong","biShort","brachialis"],triceps:["triLong","triLateral","triMedial"],forearms:["grip"],core:["rectus","oblique","transverse"],glutes:["gluteMax"],quads:["vastLat","vastMed","vastInt"],hamstrings:["bfLong","semiT","semiM"],adductors:["addMagnus"],hipFlexors:["iliopsoas"],calves:["gastMed","gastLat","soleus"],shin:["tibAnt"]};
function family(pattern,muscle,equipment,pose,roles,heads,names){
 const groups=parse(roles),detail=parse(heads);
 const add=(ids,n)=>{for(const id of ids.split(" "))if(!detail[id])detail[id]=n};
 if(pattern==="Horizontal pull"){
  add("teresMajor trapLower biLong biShort brachialis brachioradialis",2);
  add("infra teresMinor grip",1);
  if(equipment==="Barbell"){add("gluteMax bfLong semiT semiM vastLat vastMed vastInt rectus oblique transverse multifidus",1);}
  if(equipment==="Bodyweight"){add("rectus oblique transverse gluteMax",1);}
 }
 if(pattern==="Vertical pull"){add("teresMajor biLong biShort brachialis brachioradialis trapLower",2);add("grip infra teresMinor",1);}
 if(pattern==="Horizontal push"||pattern==="Vertical push"){add("triLong triLateral triMedial",3);add("deltFront",2);if(pattern==="Vertical push")add("trapUpper trapLower serratus",2);if(pose==="pushup")add("rectus oblique transverse gluteMax",1);}
 if(pattern==="Squat"||pattern==="Lunge"){add("addMagnus",2);if(equipment!=="Machine"){add("rectus oblique transverse erectors soleus gastMed gastLat",1);add("gluteMed",2);}}
 if(pattern==="Hip hinge"){add("rectus oblique transverse",1);if(equipment==="Barbell"||equipment==="Dumbbell")add("grip",2);}
 if(pattern==="Shoulder abduction"){add("trapUpper serratus",2);}
 if(pattern==="Elbow flexion"){add("brachioradialis",2);add("grip",1);}
 // Fill omitted individual heads for explicitly listed broad roles, conservatively.
 for(const [group,n] of Object.entries(groups))if(!Object.keys(detail).some(id=>HEAD_GROUP.get(id)===group))for(const id of groupHeads[group]||[])detail[id]=Math.min(n,3);
 for(const [id,n] of Object.entries(detail)){const group=HEAD_GROUP.get(id);if(!group)throw Error("Unknown muscle "+id);groups[group]=Math.max(groups[group]||0,n)}
 for(const [id,n] of Object.entries(groups))if(!GROUP_BY_ID.has(id)||!Number.isInteger(n)||n<1||n>5)throw Error("Invalid group role "+id);
 for(const name of names.split("|")){
  const individual={...detail},individualGroups={...groups};
  if(pattern==="Horizontal pull"&&equipment==="Dumbbell"&&/One-arm Dumbbell Row/i.test(name)){
   for(const id of ["erectors","multifidus","rectus","oblique","transverse","gluteMax","bfLong","semiT","semiM"])individual[id]=1;
  }
  if(name==="Bent-over Rear Delt Raise"){for(const id of ["erectors","multifidus","gluteMax","bfLong","semiT","semiM","rectus","oblique","transverse"])individual[id]=1;}
  for(const [id,n] of Object.entries(individual)){const group=HEAD_GROUP.get(id);individualGroups[group]=Math.max(individualGroups[group]||0,n);}
  const entry={name,muscle,equipment,pose,pattern,roles:individualGroups,detail:individual,loadType:equipment==="Bodyweight"?"bodyweight":equipment==="Assisted"?"assisted":"external"};
  const key=muscleNameKey(name);if(aliases.has(key))throw Error("Duplicate muscle exercise "+name);catalog.push(entry);aliases.set(key,entry);
 }
}
// 5/4 = primary; 3/2 = indirect; 1 = stabilising involvement.
// Head roles are qualitative anatomical estimates; absent = not individually modelled.
family("Horizontal push","Chest","Barbell","bench","chest:5 shoulders:3 triceps:3","pecClav:4 pecStern:5 deltFront:3 triLong:3 triLateral:3 triMedial:3","Bench Press (Barbell)|Close-grip Bench Press (Barbell)|Paused Bench Press");
family("Horizontal push","Chest","Dumbbell","bench","chest:5 shoulders:3 triceps:3","pecClav:4 pecStern:5 deltFront:3 triLong:3 triLateral:3 triMedial:3","Bench Press (Dumbbell)|Floor Press (Dumbbell)|Neutral-grip Dumbbell Press");
family("Horizontal push","Chest","Dumbbell","incline","chest:5 shoulders:4 triceps:3","pecClav:5 pecStern:3 deltFront:4 triLong:3 triLateral:3 triMedial:3","Incline Bench Press (Dumbbell)|Low Incline Dumbbell Press");
family("Horizontal push","Chest","Barbell","incline","chest:5 shoulders:4 triceps:3","pecClav:5 pecStern:3 deltFront:4","Incline Bench Press (Barbell)");
family("Horizontal push","Chest","Machine","seated","chest:5 shoulders:3 triceps:3","pecClav:4 pecStern:5 deltFront:3","Chest Press (Machine)|Seated Chest Press|Smith Machine Bench Press");
family("Horizontal push","Chest","Bodyweight","pushup","chest:5 shoulders:3 triceps:3 core:1","pecStern:5 pecClav:4 deltFront:3 serratus:3","Push-up|Incline Push-up|Decline Push-up|Knee Push-up");
family("Horizontal push","Chest","Bodyweight","dip","chest:5 triceps:4 shoulders:3","pecStern:5 deltFront:3 triLong:4 triLateral:4 triMedial:4","Chest Dip");
family("Chest adduction","Chest","Cable","fly","chest:5 shoulders:2","pecStern:5 pecClav:4 deltFront:2","Cable Fly|Standing Cable Crossover|Mid Cable Fly");
family("Chest adduction","Chest","Cable","fly","chest:5 shoulders:2","pecClav:5 pecStern:3 deltFront:2","Low-to-high Cable Fly");
family("Chest adduction","Chest","Cable","fly","chest:5 shoulders:2","pecStern:5 pecClav:3 deltFront:2","High-to-low Cable Fly");
family("Chest adduction","Chest","Dumbbell","fly","chest:5 shoulders:2","pecStern:5 pecClav:4 deltFront:2","Dumbbell Fly|Incline Dumbbell Fly");
family("Chest adduction","Chest","Machine","fly","chest:5 shoulders:2","pecStern:5 pecClav:4","Pec Deck|Machine Chest Fly");
family("Vertical pull","Back","Cable","pulldown","back:5 biceps:3 forearms:2 shoulders:2","lats:5 trapLower:3 biLong:3 biShort:3 brachialis:3 grip:2","Lat Pulldown|Wide-grip Lat Pulldown|Neutral-grip Lat Pulldown|Single-arm Lat Pulldown|Close-grip Lat Pulldown");
family("Vertical pull","Back","Bodyweight","pullup","back:5 biceps:3 forearms:3 core:1","lats:5 trapLower:3 biLong:3 biShort:3 brachialis:3 grip:3","Pull-up|Neutral-grip Pull-up|Wide-grip Pull-up");
family("Vertical pull","Back","Bodyweight","pullup","back:5 biceps:4 forearms:3","lats:5 biLong:4 biShort:4 brachialis:4 grip:3","Chin-up");
family("Vertical pull","Back","Assisted","pullup","back:5 biceps:3 forearms:2","lats:5 biLong:3 biShort:3","Assisted Pull-up|Assisted Chin-up");
family("Horizontal pull","Back","Cable","row","back:5 biceps:3 shoulders:3 forearms:2","lats:4 teresMajor:3 trapMiddle:5 rhomboids:5 deltRear:3 biLong:3 biShort:3 brachialis:3 grip:2","Seated Cable Row|Wide-grip Cable Row|Single-arm Cable Row|Chest-supported Cable Row");
family("Horizontal pull","Back","Barbell","bentrow","back:5 biceps:3 shoulders:3 forearms:3 core:2 hamstrings:1","lats:4 trapMiddle:5 rhomboids:5 erectors:3 deltRear:3 grip:3","Bent-over Row (Barbell)|Pendlay Row|Underhand Barbell Row|T-bar Row");
family("Horizontal pull","Back","Dumbbell","bentrow","back:5 biceps:3 shoulders:3 forearms:2","lats:5 trapMiddle:4 rhomboids:4 deltRear:3 grip:2","One-arm Dumbbell Row|Chest-supported Dumbbell Row|Incline Dumbbell Row");
family("Horizontal pull","Back","Machine","row","back:5 biceps:3 shoulders:3","lats:4 teresMajor:3 trapMiddle:5 rhomboids:5 deltRear:3 biLong:3 biShort:3 brachialis:3","Machine Row|Chest-supported Machine Row|High Row (Machine)");
family("Horizontal pull","Back","Bodyweight","row","back:5 biceps:3 shoulders:3 core:2","lats:4 trapMiddle:5 rhomboids:5 deltRear:3","Inverted Row|TRX Row");
family("Shoulder extension","Back","Cable","pulldown","back:5 core:1 triceps:2","lats:5 triLong:2","Straight-arm Pulldown|Cable Pullover");
family("Shoulder extension","Back","Dumbbell","bench","back:4 chest:3 triceps:2","lats:4 pecStern:3 triLong:2","Dumbbell Pullover");
family("Hip hinge","Back","Barbell","hinge","glutes:5 hamstrings:4 back:4 quads:3 core:2 forearms:3 adductors:3","gluteMax:5 bfLong:4 semiT:4 semiM:4 erectors:4 lats:2 trapUpper:2 grip:3 addMagnus:3 vastLat:3 vastMed:3 vastInt:3","Deadlift (Barbell)|Conventional Deadlift|Paused Deadlift|Deficit Deadlift");
family("Hip hinge","Legs","Barbell","hinge","glutes:5 hamstrings:5 back:3 core:2 forearms:3 adductors:3","gluteMax:5 bfLong:5 semiT:5 semiM:5 erectors:3 grip:3 addMagnus:3","Romanian Deadlift|Stiff-leg Deadlift|Good Morning (Barbell)");
family("Hip hinge","Legs","Dumbbell","hinge","glutes:5 hamstrings:5 back:3 core:2 forearms:3","gluteMax:5 bfLong:5 semiT:5 semiM:5 erectors:3 grip:3","Dumbbell Romanian Deadlift|Single-leg Romanian Deadlift|Dumbbell Deadlift");
family("Hip hinge","Legs","Barbell","hinge","glutes:5 hamstrings:3 back:4 quads:4 adductors:4 core:2 forearms:3","gluteMax:5 addMagnus:4 erectors:4 vastLat:4 vastMed:4 vastInt:4 bfLong:3 semiT:3 semiM:3 grip:3","Sumo Deadlift|Trap Bar Deadlift");
family("Hip hinge","Back","Bodyweight","hinge","back:5 glutes:4 hamstrings:3","erectors:5 gluteMax:4 bfLong:3 semiT:3 semiM:3","Back Extension|45-degree Back Extension|Reverse Hyperextension");
family("Hip hinge","Glutes","Cable","hinge","glutes:5 hamstrings:4 back:2","gluteMax:5 bfLong:4 semiT:4 semiM:4","Cable Pull-through");
family("Hip hinge","Full body","Kettlebell","hinge","glutes:5 hamstrings:4 back:3 core:3 forearms:3","gluteMax:5 bfLong:4 semiT:4 semiM:4 erectors:3 grip:3","Kettlebell Swing|Single-arm Kettlebell Swing");
family("Vertical push","Shoulders","Dumbbell","overhead","shoulders:5 triceps:4 core:2","deltFront:5 deltSide:4 triLong:3 triLateral:4 triMedial:4","Shoulder Press (Dumbbell)|Arnold Press|Seated Dumbbell Press");
family("Vertical push","Shoulders","Barbell","overhead","shoulders:5 triceps:4 core:2","deltFront:5 deltSide:4 triLong:3 triLateral:4 triMedial:4","Overhead Press (Barbell)|Push Press|Landmine Press");
family("Vertical push","Shoulders","Machine","overhead","shoulders:5 triceps:4","deltFront:5 deltSide:4 triLateral:4 triMedial:4","Shoulder Press (Machine)|Smith Machine Shoulder Press");
family("Vertical push","Shoulders","Bodyweight","overhead","shoulders:5 triceps:4 core:2","deltFront:5 deltSide:4 triLateral:4","Pike Push-up|Handstand Push-up");
family("Shoulder abduction","Shoulders","Dumbbell","fly","shoulders:5 back:2","deltSide:5 supra:3 trapUpper:2","Lateral Raise|Dumbbell Lateral Raise|Seated Lateral Raise");
family("Shoulder abduction","Shoulders","Cable","fly","shoulders:5 back:2","deltSide:5 supra:3 trapUpper:2","Cable Lateral Raise|Behind-body Cable Lateral Raise");
family("Shoulder abduction","Shoulders","Machine","fly","shoulders:5","deltSide:5 supra:3","Machine Lateral Raise");
family("Shoulder flexion","Shoulders","Dumbbell","fly","shoulders:5 chest:2","deltFront:5 pecClav:2","Front Raise|Dumbbell Front Raise");
family("Shoulder horizontal abduction","Shoulders","Dumbbell","bentrow","shoulders:5 back:3","deltRear:5 trapMiddle:3 rhomboids:3","Reverse Fly|Bent-over Rear Delt Raise|Chest-supported Reverse Fly");
family("Shoulder horizontal abduction","Shoulders","Cable","row","shoulders:5 back:4","deltRear:5 infra:3 teresMinor:3 trapMiddle:4 rhomboids:4","Face Pull|Cable Reverse Fly");
family("Shoulder horizontal abduction","Shoulders","Machine","fly","shoulders:5 back:3","deltRear:5 trapMiddle:3 rhomboids:3","Reverse Pec Deck");
family("Shoulder rotation","Shoulders","Cable","fly","shoulders:5","infra:5 teresMinor:5","Cable External Rotation|Band External Rotation");
family("Shoulder rotation","Shoulders","Cable","fly","shoulders:5 chest:2","subscap:5 pecStern:2","Cable Internal Rotation|Band Internal Rotation");
family("Scapular elevation","Back","Dumbbell","standing","back:5 forearms:3","trapUpper:5 grip:3","Dumbbell Shrug|Farmer Shrug");
family("Scapular elevation","Back","Barbell","standing","back:5 forearms:3","trapUpper:5 grip:3","Barbell Shrug");
family("Elbow flexion","Arms","Dumbbell","curl","biceps:5 forearms:2","biLong:5 biShort:5 brachialis:4 grip:2","Biceps Curl (Dumbbell)|Incline Dumbbell Curl|Concentration Curl|Alternating Dumbbell Curl|Dumbbell Preacher Curl");
family("Elbow flexion","Arms","Barbell","curl","biceps:5 forearms:2","biLong:5 biShort:5 brachialis:4 grip:2","Biceps Curl (Barbell)|EZ-bar Curl|Barbell Preacher Curl|Drag Curl");
family("Elbow flexion","Arms","Cable","curl","biceps:5 forearms:2","biLong:5 biShort:5 brachialis:4","Cable Curl|Bayesian Curl|High Cable Curl|Rope Curl");
family("Elbow flexion","Arms","Dumbbell","curl","biceps:5 forearms:3","biLong:3 biShort:3 brachialis:5 brachioradialis:5","Hammer Curl|Cross-body Hammer Curl");
family("Elbow flexion","Arms","Barbell","curl","biceps:5 forearms:3","brachialis:4 brachioradialis:5 biLong:2 biShort:2 wristExt:3","Reverse Curl");
family("Elbow extension","Arms","Cable","curl","triceps:5","triLong:4 triLateral:5 triMedial:5","Triceps Pushdown|Rope Pushdown|Straight-bar Pushdown|Single-arm Pushdown");
family("Elbow extension","Arms","Cable","overhead","triceps:5","triLong:5 triLateral:4 triMedial:4","Overhead Cable Triceps Extension");
family("Elbow extension","Arms","Dumbbell","overhead","triceps:5","triLong:5 triLateral:4 triMedial:4","Overhead Triceps Extension|Dumbbell Skull Crusher|Dumbbell Triceps Kickback");
family("Elbow extension","Arms","Barbell","bench","triceps:5","triLong:5 triLateral:4 triMedial:4","Skull Crusher (EZ-bar)|Lying Triceps Extension");
family("Elbow extension","Arms","Bodyweight","dip","triceps:5 chest:3 shoulders:3","triLong:4 triLateral:5 triMedial:5 pecStern:3 deltFront:3","Bench Dip|Diamond Push-up|Triceps Dip");
family("Grip","Arms","Dumbbell","standing","forearms:5 core:2 back:2","grip:5 trapUpper:2 oblique:2","Farmer Carry|Suitcase Carry|Dumbbell Hold");
family("Grip","Arms","Bodyweight","pullup","forearms:5 back:2 shoulders:1","grip:5 lats:2","Dead Hang|Towel Hang");
family("Wrist flexion","Arms","Dumbbell","curl","forearms:5","wristFlex:5","Wrist Curl|Dumbbell Wrist Curl");
family("Wrist extension","Arms","Dumbbell","curl","forearms:5","wristExt:5","Reverse Wrist Curl");
family("Squat","Legs","Barbell","squat","quads:5 glutes:4 adductors:3 back:2 core:3","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:4 addMagnus:3 erectors:2","Squat (Barbell)|High-bar Squat|Low-bar Squat|Pause Squat|Front Squat|Box Squat");
family("Squat","Legs","Dumbbell","squat","quads:5 glutes:4 adductors:3 core:2","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:4","Goblet Squat|Dumbbell Squat|Sumo Goblet Squat");
family("Squat","Legs","Machine","legpress","quads:5 glutes:4 adductors:3","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:4","Leg Press|Hack Squat|Belt Squat|Smith Machine Squat|Single-leg Press");
family("Squat","Legs","Bodyweight","squat","quads:5 glutes:4 core:2","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:4","Bodyweight Squat|Pistol Squat|Wall Sit");
family("Knee extension","Legs","Machine","legpress","quads:5","rectFem:5 vastLat:5 vastMed:5 vastInt:5","Leg Extension|Single-leg Extension");
family("Knee flexion","Legs","Machine","legpress","hamstrings:5 calves:2","bfLong:5 bfShort:5 semiT:5 semiM:5 gastMed:2 gastLat:2","Leg Curl|Seated Leg Curl|Lying Leg Curl|Standing Leg Curl|Single-leg Curl");
family("Knee flexion","Legs","Bodyweight","hinge","hamstrings:5 glutes:2 calves:2","bfLong:5 bfShort:5 semiT:5 semiM:5","Nordic Hamstring Curl|Sliding Leg Curl|Swiss Ball Leg Curl");
family("Lunge","Legs","Dumbbell","lunge","quads:5 glutes:5 adductors:3 core:2 hamstrings:2","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:5 gluteMed:3","Lunge (Dumbbell)|Bulgarian Split Squat|Reverse Lunge|Walking Lunge|Step-up|Dumbbell Split Squat");
family("Lunge","Legs","Bodyweight","lunge","quads:5 glutes:4 adductors:3 core:2","vastLat:5 vastMed:5 vastInt:5 gluteMax:4 gluteMed:3","Bodyweight Lunge|Bodyweight Split Squat|Lateral Lunge");
family("Hip extension","Glutes","Barbell","bridge","glutes:5 hamstrings:3 adductors:2","gluteMax:5 bfLong:3 semiT:3 semiM:3","Hip Thrust|Barbell Glute Bridge|Single-leg Hip Thrust");
family("Hip extension","Glutes","Bodyweight","bridge","glutes:5 hamstrings:3","gluteMax:5 bfLong:3 semiT:3 semiM:3","Glute Bridge|Single-leg Glute Bridge|Frog Pump");
family("Hip extension","Glutes","Cable","hinge","glutes:5 hamstrings:3","gluteMax:5 bfLong:3 semiT:3 semiM:3","Cable Glute Kickback");
family("Hip abduction","Glutes","Machine","seated","glutes:5","gluteMed:5 gluteMin:5 gluteMax:2","Hip Abduction|Hip Abduction (Machine)");
family("Hip abduction","Glutes","Bodyweight","standing","glutes:5","gluteMed:5 gluteMin:5","Side-lying Hip Abduction|Clamshell|Lateral Band Walk");
family("Hip adduction","Legs","Machine","seated","adductors:5","addLong:5 addMagnus:5 addBrevis:5 gracilis:4","Hip Adduction|Hip Adduction (Machine)");
family("Hip adduction","Legs","Bodyweight","crunch","adductors:5 core:3","addLong:5 addMagnus:5 addBrevis:4 gracilis:4 oblique:3","Copenhagen Plank");
family("Ankle plantarflexion","Legs","Machine","standing","calves:5","gastMed:5 gastLat:5 soleus:4","Standing Calf Raise|Leg Press Calf Raise|Donkey Calf Raise");
family("Ankle plantarflexion","Legs","Machine","seated","calves:5","soleus:5 gastMed:2 gastLat:2","Seated Calf Raise");
family("Ankle plantarflexion","Legs","Bodyweight","standing","calves:5","gastMed:5 gastLat:5 soleus:4","Bodyweight Calf Raise|Single-leg Calf Raise");
family("Ankle dorsiflexion","Legs","Bodyweight","standing","shin:5","tibAnt:5","Tibialis Raise|Wall Tibialis Raise");
family("Trunk flexion","Core","Bodyweight","crunch","core:5","rectus:5 oblique:2","Crunch|Reverse Crunch|Bicycle Crunch");
family("Trunk flexion","Core","Bodyweight","crunch","core:5 hipFlexors:4","rectus:5 iliopsoas:4","Sit-up|V-up");
family("Trunk flexion","Core","Cable","crunch","core:5","rectus:5 oblique:2","Cable Crunch|Kneeling Cable Crunch");
family("Hip flexion","Core","Bodyweight","pullup","hipFlexors:5 core:4 forearms:2","iliopsoas:5 rectus:4 grip:2","Hanging Leg Raise|Hanging Knee Raise|Toes-to-bar");
family("Hip flexion","Core","Bodyweight","crunch","hipFlexors:5 core:3","iliopsoas:5 rectus:3","Lying Leg Raise|Flutter Kick");
family("Trunk rotation","Core","Bodyweight","crunch","core:5","oblique:5 internalOblique:5","Russian Twist|Side Crunch");
family("Trunk rotation","Core","Cable","row","core:5 shoulders:2","oblique:5 internalOblique:5","Cable Woodchop|Cable Rotation");
family("Anti-rotation","Core","Cable","standing","core:5","oblique:5 internalOblique:5 transverse:4","Pallof Press");
family("Trunk stability","Core","Bodyweight","crunch","core:5 shoulders:2 glutes:2","rectus:4 transverse:5 oblique:4 internalOblique:4","Plank|Dead Bug|Bird Dog|Hollow Hold");
family("Trunk stability","Core","Bodyweight","crunch","core:5 glutes:3","oblique:5 internalOblique:5 transverse:4 gluteMed:3","Side Plank");
family("Trunk stability","Core","Bodyweight","crunch","core:5 back:3 shoulders:3","rectus:5 transverse:4 lats:3","Ab Wheel Rollout");
family("Combined push","Full body","Barbell","squat","quads:5 glutes:4 shoulders:5 triceps:4 core:3","vastLat:5 vastMed:5 vastInt:5 gluteMax:4 deltFront:5 triLateral:4","Thruster");
family("Combined pull","Full body","Other","overhead","back:4 core:4 shoulders:3 glutes:3","lats:4 rectus:4 oblique:3","Ball Slam");
for(const e of OLYMPIC_LIFTS)family(e.pattern,"Olympic weightlifting","Barbell",e.pose,e.roles,e.heads,e.name);

// Only explicit aliases, no substring guesses for a personal exercise.
// Bodyweight progressions: qualitative roles, not measured activation.
// https://www.acefitness.org/continuing-education/certified/february-2021/7780/how-to-design-body-weight-training-workouts-using-the-ace-integrated-fitness-training-model/
family("Horizontal push","Chest","Bodyweight","pushup","chest:5 triceps:4 shoulders:3 core:2","pecStern:5 pecClav:4 deltFront:3 triLong:4 triLateral:4 triMedial:4 serratus:3 rectus:2 oblique:2 gluteMax:1","Close-grip Push-up|Ring Push-up|Archer Push-up|One-arm Push-up|Wide Push-up|Explosive Push-up|Wall Push-up");
family("Horizontal push","Shoulders","Bodyweight","pushup","shoulders:5 chest:4 triceps:4 core:3","deltFront:5 pecClav:4 pecStern:4 triLong:4 triLateral:4 triMedial:4 serratus:3 rectus:3 oblique:2 gluteMax:1","Pseudo Planche Push-up");
family("Scapular protraction","Chest","Bodyweight","pushup","core:2 shoulders:2","serratus:5 pecMinor:2 deltFront:1 rectus:2 transverse:2 gluteMax:1","Scapular Push-up|Push-up Plus");
family("Vertical pull","Back","Bodyweight","pullup","back:5 biceps:4 forearms:3 core:2","lats:5 teresMajor:3 trapLower:3 biLong:4 biShort:4 brachialis:4 brachioradialis:3 grip:3 rectus:2 oblique:2","Archer Pull-up|Chest-to-bar Pull-up|Commando Pull-up|Ring Pull-up|L-sit Pull-up|One-arm Pull-up");
family("Scapular depression","Back","Bodyweight","pullup","back:5 forearms:2","trapLower:5 lats:3 trapMiddle:3 rhomboids:3 grip:2","Scapular Pull-up");
family("Horizontal pull","Back","Bodyweight","row","back:5 biceps:3 shoulders:3 core:2","lats:4 trapMiddle:5 rhomboids:5 deltRear:3 biLong:3 biShort:3 brachialis:3 rectus:2 gluteMax:1","Ring Row|Feet-elevated Inverted Row|Archer Inverted Row");
family("Elbow extension","Arms","Bodyweight","dip","triceps:5 chest:4 shoulders:3","triLong:4 triLateral:5 triMedial:5 pecStern:4 deltFront:3 serratus:2","Parallel-bar Dip|Ring Dip|Straight-bar Dip");
family("Combined pull and push","Full body","Bodyweight","pullup","back:5 chest:4 triceps:4 biceps:4 shoulders:3 forearms:3 core:2","lats:5 teresMajor:3 trapLower:3 trapMiddle:3 biLong:4 biShort:4 brachialis:4 grip:3 pecStern:4 pecClav:3 triLong:4 triLateral:4 triMedial:4 deltFront:3 serratus:2 rectus:2 oblique:2","Muscle-up|Ring Muscle-up");
family("Vertical push","Shoulders","Bodyweight","overhead","shoulders:5 triceps:4 core:2","deltFront:5 deltSide:4 triLong:4 triLateral:4 triMedial:4 trapUpper:3 serratus:3 rectus:2 gluteMax:1","Elevated Pike Push-up|Wall Handstand Push-up");
family("Squat","Legs","Bodyweight","squat","quads:5 glutes:4 calves:2","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:4 gastMed:2 gastLat:2 soleus:2","Jump Squat|Shrimp Squat|Cossack Squat");
family("Lunge","Legs","Bodyweight","lunge","quads:5 glutes:4 adductors:3 core:2","vastLat:5 vastMed:5 vastInt:5 rectFem:3 gluteMax:4 gluteMed:3 addMagnus:3 rectus:2","Bodyweight Step-up|Jump Lunge|Reverse Bodyweight Lunge");
family("Knee extension","Legs","Bodyweight","squat","quads:5 core:1","rectFem:5 vastLat:5 vastMed:5 vastInt:5 rectus:1","Sissy Squat|Reverse Nordic Curl");
family("Hip flexion","Core","Bodyweight","crunch","hipFlexors:4 core:5 shoulders:2","iliopsoas:4 rectus:5 oblique:3 transverse:3 deltFront:2 serratus:2","Mountain Climber|Seated Leg Lift");
family("Trunk flexion","Core","Bodyweight","crunch","core:5 hipFlexors:3","rectus:5 oblique:3 iliopsoas:3","Dragon Flag|Hollow Body Rock");
family("Trunk rotation","Core","Bodyweight","pullup","core:5 hipFlexors:3 forearms:2","oblique:5 internalOblique:5 rectus:4 iliopsoas:3 grip:2","Hanging Windshield Wiper");
family("Combined push","Full body","Bodyweight","pushup","chest:4 shoulders:3 triceps:3 quads:4 glutes:4 core:2 calves:2","pecStern:4 deltFront:3 triLateral:3 triMedial:3 vastLat:4 vastMed:4 vastInt:4 gluteMax:4 gastMed:2 gastLat:2 soleus:2 rectus:2","Burpee");
family("Static hold","Core","Bodyweight","crunch","core:5 hipFlexors:5 quads:3 shoulders:3 triceps:3","iliopsoas:5 rectus:5 transverse:4 oblique:3 rectFem:3 vastLat:2 vastMed:2 deltFront:3 triLong:3 triLateral:3 triMedial:3 trapLower:2","L-sit|Tuck L-sit|V-sit");
family("Static hold","Back","Bodyweight","pullup","back:5 core:4 shoulders:3 forearms:3 triceps:2","lats:5 teresMajor:4 trapLower:3 trapMiddle:3 deltRear:3 triLong:2 grip:3 rectus:4 transverse:3 gluteMax:2 vastLat:1","Front Lever|Tuck Front Lever|Advanced Tuck Front Lever|Straddle Front Lever");
family("Static hold","Shoulders","Bodyweight","pullup","shoulders:4 chest:4 back:3 biceps:3 core:3 forearms:3","deltFront:4 pecStern:4 pecClav:3 lats:3 teresMajor:3 biLong:3 biShort:3 grip:3 erectors:2 rectus:3 gluteMax:2","Back Lever|Tuck Back Lever");
family("Static hold","Shoulders","Bodyweight","pushup","shoulders:5 chest:4 triceps:4 core:4","deltFront:5 pecStern:4 pecClav:4 triLong:4 triLateral:4 triMedial:4 serratus:4 rectus:4 transverse:3 oblique:3 gluteMax:2 vastLat:1","Planche|Tuck Planche|Advanced Tuck Planche|Straddle Planche");
family("Static hold","Shoulders","Bodyweight","overhead","shoulders:5 triceps:4 back:3 core:3 forearms:2","deltFront:5 deltSide:4 triLong:4 triLateral:4 triMedial:4 trapUpper:3 trapLower:3 serratus:3 rectus:3 oblique:2 transverse:2 wristFlex:2 wristExt:2","Handstand|Wall Handstand");
family("Static hold","Shoulders","Bodyweight","pushup","shoulders:4 triceps:4 core:3 forearms:2","deltFront:4 triLong:4 triLateral:4 triMedial:4 serratus:3 rectus:3 oblique:2 wristFlex:2 wristExt:2","Frog Stand");
family("Static hold","Arms","Bodyweight","pullup","biceps:5 back:4 forearms:4 shoulders:2","biLong:5 biShort:5 brachialis:4 brachioradialis:4 lats:4 teresMajor:3 trapLower:3 grip:4 deltRear:2","Flexed-arm Hang");
family("Static hold","Arms","Bodyweight","dip","triceps:4 shoulders:4 chest:3 back:2 core:2","triLong:4 triLateral:4 triMedial:4 deltFront:4 pecStern:3 trapLower:2 rectus:2 serratus:2","Support Hold|Ring Support Hold");
family("Static hold","Glutes","Bodyweight","bridge","glutes:5 hamstrings:3 core:2","gluteMax:5 bfLong:3 semiT:3 semiM:3 rectus:2","Glute Bridge Hold");
family("Static hold","Core","Bodyweight","crunch","back:4 glutes:4 hamstrings:3 shoulders:2","erectors:4 multifidus:3 gluteMax:4 bfLong:3 semiT:3 semiM:3 deltRear:2","Arch Hold|Reverse Plank");
export const MUSCLE_EXERCISES=Object.freeze(catalog);
for(const [alias,name] of [...OLYMPIC_ALIASES,["deadlift","Deadlift (Barbell)"],["rdl","Romanian Deadlift"],["bench press","Bench Press (Barbell)"],["squat","Squat (Barbell)"],["lat pull down","Lat Pulldown"],["pull up","Pull-up"],["push up","Push-up"],["cable flye","Cable Fly"],["leg curls","Leg Curl"],["barbell row","Bent-over Row (Barbell)"],["horizontal row","Machine Row"],["horizontal rows","Machine Row"],["horizontal machine row","Machine Row"],["seated machine row","Machine Row"],["seated row","Seated Cable Row"],["cable row","Seated Cable Row"],["horizontal cable row","Seated Cable Row"],["low row","Seated Cable Row"],["press up","Push-up"],["press ups","Push-up"],["press-up","Push-up"],["press-ups","Push-up"],["push ups","Push-up"],["pushups","Push-up"],["push-ups","Push-up"],["diamond press up","Diamond Push-up"],["diamond press ups","Diamond Push-up"],["incline press up","Incline Push-up"],["incline press ups","Incline Push-up"],["decline press up","Decline Push-up"],["decline press ups","Decline Push-up"],["australian pull up","Inverted Row"],["australian pull-up","Inverted Row"],["australian rows","Inverted Row"],["bodyweight row","Inverted Row"],["muscle up","Muscle-up"],["muscle ups","Muscle-up"],["pull ups","Pull-up"],["pull-ups","Pull-up"],["chin ups","Chin-up"],["chin-ups","Chin-up"],["l sit","L-sit"],["v sit","V-sit"],["hollow body hold","Hollow Hold"],["front lever hold","Front Lever"],["planche hold","Planche"]])aliases.set(muscleNameKey(alias),aliases.get(muscleNameKey(name)));
export function validateMuscleEmphasis(value){if(!value||typeof value!=="object"||Array.isArray(value)||!Object.keys(value).length||Object.entries(value).some(([id,n])=>!HEAD_GROUP.has(id)||!Number.isInteger(n)||n<1||n>5))throw Error("Invalid personal muscle emphasis");return value;}
export const muscleProfile=(name,variant,emphasis)=>{
 const base=aliases.get(muscleNameKey(name))||null,p=variantProfile(base,variant);
 if(!p)return null;
 const roles={...p.roles};for(const [id,n] of Object.entries(p.detail)){const group=HEAD_GROUP.get(id);if(group&&n>0)roles[group]=Math.max(roles[group]||0,n);}
 if(!emphasis||!Object.keys(emphasis).length)return p===base?p:{...p,roles};
 const personal=validateMuscleEmphasis(emphasis),detail={...p.detail,...personal};
 // Preserve any broad role not explained by head mapping, then recalculate
 // the group from its detailed roles. Personal estimates are not EMG.
 for(const [id,,heads] of MUSCLE_GROUPS){
  if(!heads.some(([h])=>Object.hasOwn(personal,h)))continue;
  const originalMax=Math.max(0,...heads.map(([h])=>p.detail[h]||0));
  const broad=(roles[id]||0)>originalMax?roles[id]:0;
  const n=Math.max(broad,...heads.map(([h])=>detail[h]||0));
  if(n>0)roles[id]=n;
 }
 return {...p,roles,detail,personalEmphasis:{...personal}};
};
export const roleWeight=n=>n>=4?1:n>=2?.5:n===1?.25:0;
export const volumeBand=(n,target=10)=>n<=0?0:n/target>=1?5:n/target>=.75?4:n/target>=.5?3:n/target>=.25?2:1;
export function muscleTraining(rows,{from,to,now=Date.now(),mode="all"}={}){
 const groups={},heads={},patterns={},unknown=new Map(),seen=new Set(),exercises=new Set();const holdGroups={},holdHeads={};let timedHolds=0,holdSeconds=0;let personalized=0,mapped=0,total=0,recorded=0,warmup=0,technique=0,unclassified=0,rated=0,demanding=0,lighter=0;
 for(const r of rows){
  if(r.type!=="strength"||!r.id||seen.has(r.id)||(!validHoldSeconds(r.holdSeconds)&&(!Number.isInteger(r.reps)||r.reps<1))||r.day<from||r.day>to||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now)continue;
  seen.add(r.id);if(validHoldSeconds(r.holdSeconds)){if(includeTrainingSet(r,mode)){timedHolds++;holdSeconds+=r.holdSeconds;const p=muscleProfile(r.name,r.variant,r.emphasis);if(p){for(const [id,n] of Object.entries(p.roles))if(n>0)holdGroups[id]=(holdGroups[id]||0)+r.holdSeconds;for(const [id,n] of Object.entries(p.detail))if(n>0)holdHeads[id]=(holdHeads[id]||0)+r.holdSeconds;}}continue;}recorded++;if(r.setType==="warmup")warmup++;if(r.setType==="technique")technique++;if(!r.setType)unclassified++;
  const effort=effortBand(r);if(!isPracticeSet(r)&&effort!=="unknown"){rated++;if(effort==="demanding")demanding++;else lighter++;}
  if(!includeTrainingSet(r,mode))continue;total++;const p=muscleProfile(r.name,r.variant,r.emphasis);
  if(!p){unknown.set(r.name,(unknown.get(r.name)||0)+1);continue;}
  mapped++;if(p.personalEmphasis)personalized++;exercises.add(p.name);patterns[p.pattern]=(patterns[p.pattern]||0)+1;
  for(const [id,n] of Object.entries(p.roles)){const g=groups[id]??={sets:0,direct:0,indirect:0,stabilising:0};g.sets+=roleWeight(n);if(n>=4)g.direct++;else if(n>=2)g.indirect++;else g.stabilising++;}
  for(const [id,n] of Object.entries(p.detail))heads[id]=(heads[id]||0)+roleWeight(n);
 }
 return {groups,heads,patterns,personalized,timedHolds,holdSeconds,holdGroups,holdHeads,unknown:[...unknown].map(([name,sets])=>({name,sets})),mapped,total,recorded,warmup,technique,unclassified,rated,demanding,lighter,exerciseCount:exercises.size,groupCount:Object.values(groups).filter(g=>g.direct>0||g.indirect>0).length};
}
