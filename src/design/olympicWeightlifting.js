// Olympic weightlifting and its training derivatives. Only the snatch and
// clean and jerk are competition lifts. Scores describe estimated roles,
// not EMG, measured activation, or loading prescriptions.
// https://iwf.sport/2017/11/27/2-olympic-weightlifting-lifts/
// https://www.nsca.com/globalassets/about/position-statements/weighlifting-for-sports-performance.pdf
const pullHeads="gluteMax:5 vastLat:4 vastMed:4 vastInt:4 bfLong:3 semiT:3 semiM:3 erectors:4 trapUpper:4 gastMed:3 gastLat:3 soleus:3 grip:3 rectus:2 transverse:2 addMagnus:2";
const cleanHeads="gluteMax:5 vastLat:5 vastMed:5 vastInt:5 bfLong:3 semiT:3 semiM:3 erectors:4 trapUpper:4 gastMed:3 gastLat:3 soleus:3 grip:3 rectus:3 transverse:3 addMagnus:3 deltFront:2";
const powerCleanHeads=cleanHeads.replaceAll("vastLat:5","vastLat:4").replaceAll("vastMed:5","vastMed:4").replaceAll("vastInt:5","vastInt:4");
const overhead=" deltSide:4 triLong:3 triLateral:4 triMedial:4 serratus:3 supra:2 infra:2 subscap:2";
const snatchHeads=cleanHeads.replace("deltFront:2","deltFront:4")+overhead;
const powerSnatchHeads=powerCleanHeads.replace("deltFront:2","deltFront:4")+overhead;
const strictPress=cleanHeads.replace("deltFront:2","deltFront:5")+overhead.replace("triLong:3","triLong:4");
const jerkHeads="gluteMax:4 vastLat:5 vastMed:5 vastInt:5 erectors:2 rectus:3 transverse:3 trapUpper:3 deltFront:4 deltSide:3 triLong:3 triLateral:4 triMedial:4 serratus:3 gastMed:4 gastLat:4 soleus:3";
const groups="glutes:5 quads:4 back:4 hamstrings:3 calves:3 core:3 forearms:3";
const receive="glutes:5 quads:5 back:4 hamstrings:3 calves:3 core:3 forearms:3";
const jerkGroups="glutes:4 quads:5 back:3 calves:4 core:3 shoulders:4 triceps:4";
const pullAbilities=["strength","power","coordination","trunk","grip"];
const catchAbilities=[...pullAbilities,"balance"];
const overheadAbilities=[...catchAbilities,"overhead"];
const make=(name,kind,pattern,pose,roles,heads,abilities,reason,extra={})=>({name,kind,pattern,pose,roles,heads,abilities,reason,...extra});
const cleanReason="Combines rapid hip and knee extension with receiving the bar in the front rack.";
const snatchReason="Combines explosive extension and receiving the bar overhead; challenges coordination and overhead control.";
const jerkReason="Uses leg drive and an overhead receiving position; the receiving style affects balance and stability.";
export const OLYMPIC_LIFTS=[
 make("Clean","clean","Olympic clean","clean",receive,cleanHeads,catchAbilities,cleanReason,{catch:"full"}),
 make("Power Clean","clean","Olympic clean","clean",groups,powerCleanHeads,catchAbilities,cleanReason+" Uses a higher catch.",{catch:"power"}),
 make("Hang Clean","clean","Olympic clean","clean",receive,cleanHeads,catchAbilities,cleanReason+" Starts from the hang.",{hang:true,catch:"full"}),
 make("Hang Power Clean","clean","Olympic clean","clean",groups,powerCleanHeads,catchAbilities,cleanReason+" Hang start, higher catch.",{hang:true,catch:"power"}),
 make("Block Clean","clean","Olympic clean","clean",receive,cleanHeads,catchAbilities,cleanReason+" Begins on blocks.",{blocks:true,catch:"full"}),
 make("Snatch","snatch","Olympic snatch","snatch",receive+" shoulders:4 triceps:4",snatchHeads,overheadAbilities,snatchReason,{catch:"full",competition:true}),
 make("Power Snatch","snatch","Olympic snatch","snatch",groups+" shoulders:4 triceps:4",powerSnatchHeads,overheadAbilities,snatchReason+" Uses a higher catch.",{catch:"power"}),
 make("Hang Snatch","snatch","Olympic snatch","snatch",receive+" shoulders:4 triceps:4",snatchHeads,overheadAbilities,snatchReason+" Starts from the hang.",{hang:true,catch:"full"}),
 make("Hang Power Snatch","snatch","Olympic snatch","snatch",groups+" shoulders:4 triceps:4",powerSnatchHeads,overheadAbilities,snatchReason+" Hang start, higher catch.",{hang:true,catch:"power"}),
 make("Block Snatch","snatch","Olympic snatch","snatch",receive+" shoulders:4 triceps:4",snatchHeads,overheadAbilities,snatchReason+" Begins on blocks.",{blocks:true,catch:"full"}),
 make("Clean and Jerk","combined","Olympic clean and overhead","jerk",receive+" shoulders:4 triceps:4",cleanHeads.replace("deltFront:2","deltFront:4")+overhead,overheadAbilities,"The two-phase competition lift: front-rack clean followed by a jerk.",{catch:"full",competition:true,jerk:true}),
 make("Clean and Press","combined","Olympic clean and overhead","cleanpress",receive+" shoulders:5 triceps:4",strictPress,overheadAbilities,"Clean followed by a strict overhead press; historically contested, not a current Olympic event.",{catch:"full"}),
 make("Clean and Push Press","combined","Olympic clean and overhead","cleanpress",receive+" shoulders:4 triceps:4",cleanHeads.replace("deltFront:2","deltFront:4")+overhead,overheadAbilities,"Clean followed by a leg-assisted press without a second knee bend.",{catch:"full"}),
 make("Power Clean and Jerk","combined","Olympic clean and overhead","jerk",groups+" shoulders:4 triceps:4",powerCleanHeads.replace("deltFront:2","deltFront:4")+overhead,overheadAbilities,"Higher clean catch followed by a jerk.",{catch:"power",jerk:true}),
 make("Split Jerk","jerk","Olympic jerk","splitjerk",jerkGroups,jerkHeads+" gluteMed:3 addMagnus:2",["strength","power","coordination","overhead","balance","trunk","singleLeg"],jerkReason+" Split stance."),
 make("Push Jerk","jerk","Olympic jerk","jerk",jerkGroups,jerkHeads,["strength","power","coordination","overhead","balance","trunk"],jerkReason+" Parallel receiving stance."),
 make("Squat Jerk","jerk","Olympic jerk","snatch",jerkGroups,jerkHeads+" addMagnus:3",["strength","power","coordination","overhead","balance","trunk"],jerkReason+" Deep receiving position."),
 make("Clean Pull","pull","Olympic pull","hinge",groups,pullHeads,pullAbilities,"Clean-style pull without a catch.",{width:"clean"}),
 make("Snatch Pull","pull","Olympic pull","hinge",groups,pullHeads+" deltRear:2",pullAbilities,"Wide-grip snatch-style pull without a catch.",{width:"snatch"}),
 make("Clean High Pull","pull","Olympic pull","highpull",groups,pullHeads+" deltSide:3 brachialis:2",pullAbilities,"Clean-style pulling derivative without a catch.",{width:"clean"}),
 make("Snatch High Pull","pull","Olympic pull","highpull",groups,pullHeads+" deltSide:3 brachialis:2",pullAbilities,"Wide-grip pulling derivative without a catch.",{width:"snatch"}),
 make("Hang Clean Pull","pull","Olympic pull","hinge",groups,pullHeads,pullAbilities,"Clean-style pull from the hang without a catch.",{width:"clean",hang:true}),
 make("Hang Snatch Pull","pull","Olympic pull","hinge",groups,pullHeads+" deltRear:2",pullAbilities,"Snatch-style pull from the hang without a catch.",{width:"snatch",hang:true}),
 make("Overhead Squat","support","Olympic assistance","snatch","quads:5 glutes:4 shoulders:3 core:4 back:3","vastLat:5 vastMed:5 vastInt:5 gluteMax:4 addMagnus:3 erectors:3 transverse:4 rectus:3 deltSide:3 triLateral:2",["strength","overhead","balance","trunk","coordination"],"Squat while supporting a bar overhead; develops strength and positional control."),
 make("Snatch Balance","support","Olympic assistance","snatch","quads:5 glutes:4 shoulders:4 core:3 triceps:3","vastLat:5 vastMed:5 vastInt:5 gluteMax:4 deltFront:3 deltSide:4 triLateral:3 triMedial:3 transverse:3 erectors:2",overheadAbilities,"Practises rapid movement into the overhead receiving position.")
];
const key=n=>String(n||"").trim().toLowerCase().replace(/\s+/g," ");
const map=new Map(OLYMPIC_LIFTS.map(e=>[key(e.name),e]));
export const olympicLift=name=>map.get(key(name))||null;
export const isOlympicExercise=name=>!!olympicLift(name)||key(name)==="push press"||key(name)==="front squat";
export const OLYMPIC_ALIASES=[["Squat Clean","Clean"],["Squat Snatch","Snatch"],["Clean & Jerk","Clean and Jerk"],["Clean & Press","Clean and Press"],["Clean & Push Press","Clean and Push Press"]];
const field=(id,label,...opts)=>[id,label,opts];
export function olympicFields(name){
 const e=olympicLift(name);if(!e)return [];
 const out=[];
 if(e.hang)out.push(field("start","Hang height",["aboveKnee","Above knee"],["belowKnee","Below knee"],["highHang","High hang"]));
 if(e.blocks)out.push(field("start","Block height",["belowKnee","Below knee"],["aboveKnee","Above knee"],["highHang","High blocks"]));
 if(!e.hang&&!e.blocks&&e.kind!=="jerk"&&e.kind!=="support")out.push(field("start","Floor start",["reset","Reset each rep"],["touchAndGo","Touch and go"]));
 if(e.kind!=="jerk"&&e.kind!=="support")out.push(field("grip","Grip",["hook","Hook grip"],["standard","Overhand"],...(e.kind==="pull"?[["straps","Straps"]]:[])));
 if(e.jerk)out.push(field("receiving","Jerk style",["split","Split jerk"],["power","Push jerk"],["squat","Squat jerk"]));
 if(e.name==="Split Jerk")out.push(field("lead","Lead leg",["left","Left"],["right","Right"],["alternating","Alternating"]));
 out.push(field("pause","Pause",["none","None"],["controlled","Controlled pause"]));
 return out;
}
export const olympicDefaults=name=>Object.fromEntries(olympicFields(name).map(([id,,options])=>[id,options[0][0]]));
export function applyOlympicVariant(p,v){
 const detail={...p.detail},changes=[];
 if(v.grip==="straps"){detail.grip=Math.max(1,(detail.grip||2)-1);changes.push("Straps recorded; estimated grip demand is reduced.");}
 if(v.receiving==="split"){detail.gluteMed=Math.max(3,detail.gluteMed||0);changes.push("Split receiving position adds asymmetric hip stabilisation.");}
 if(v.receiving==="squat"){for(const id of ["vastLat","vastMed","vastInt"])detail[id]=Math.max(4,detail[id]||0);changes.push("Deep receiving position changes knee-extension demand.");}
 if(v.start||v.pause)changes.push("Starting height and pauses are recorded; no fixed activation percentage is inferred.");
 return {...p,detail,roles:{...p.roles},variant:v,changes};
}
