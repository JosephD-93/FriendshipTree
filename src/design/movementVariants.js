// Explicit catalogue families. No substring guesses for personal exercises.
// Descriptors record what was actually done. Rules are conservative qualitative
// joint-action hypotheses, not percentages, EMG coefficients or technique advice.
// https://pubmed.ncbi.nlm.nih.gov/28713459/
// https://pubmed.ncbi.nlm.nih.gov/16095407/
// https://pubmed.ncbi.nlm.nih.gov/10912892/
// https://pmc.ncbi.nlm.nih.gov/articles/PMC13808559/
const field=(id,label,...options)=>[id,label,options.map(x=>Array.isArray(x)?x:[x,x])];
const width=field("width","Grip width",["medium","Shoulder width"],["narrow","Narrow"],["wide","Wide"]);
const grip=field("grip","Grip",["pronated","Overhand"],["neutral","Neutral"],["supinated","Underhand"]);
const elbows=field("elbows","Elbow path",["natural","Natural"],["tucked","Tucked"],["flared","Flared"]);
const range=field("range","Range",["full","Full comfortable range"],["lengthened","Lengthened emphasis"],["shortened","Shortened emphasis"]);
const stance=field("stance","Stance",["medium","Hip / shoulder width"],["narrow","Narrow"],["wide","Wide"]);
const torso=field("posture","Torso",["natural","Natural"],["upright","More upright"],["lean","More forward lean"]);
const side=field("side","Execution",["bilateral","Both sides"],["unilateral","Single side"],["alternating","Alternating"]);
const schemas={
 row:[field("attachment","Attachment",["standard","Standard / fixed"],["straight","Straight bar"],["vHandle","Narrow V handle"],["neutralBar","Neutral-grip bar"],["single","Single handle"],["rope","Rope"]),width,grip,field("path","Pull path",["abdomen","Upper abdomen"],["navel","Belly button"],["chest","Chest"]),field("support","Torso support",["unsupported","Unsupported"],["chest","Chest supported"],["hand","Hand supported"]),elbows,side,range],
 pullup:[width,grip,field("posture","Torso",["natural","Natural"],["hollow","Hollow / braced"],["arched","Arched"]),field("path","Finish",["chin","Chin to bar"],["chest","Chest to bar"]),range],
 press:[field("angle","Bench angle",["flat","Flat"],["low","Low incline"],["incline","Incline"],["decline","Decline"]),width,grip,elbows,field("path","Touch / finish",["chest","Mid chest"],["upper","Upper chest"],["lower","Lower chest"]),range],
 overhead:[field("support","Position",["standing","Standing"],["seated","Seated"],["supported","Back supported"]),width,grip,elbows,field("path","Press path",["vertical","Vertical"],["forward","Forward / angled"]),range],
 squat:[field("position","Load position",["high","High bar"],["low","Low bar"],["front","Front rack"],["goblet","Goblet"],["machine","Machine"],["bodyweight","Bodyweight"]),stance,field("feet","Foot angle",["natural","Natural"],["out","More turned out"]),torso,field("depth","Depth",["comfortable","Comfortable depth"],["partial","Partial"],["parallel","Around parallel"],["deep","Below parallel"]),range],
 legpress:[field("feet","Foot height",["middle","Middle"],["high","High"],["low","Low"]),stance,side,range],
 hinge:[field("style","Hinge style",["conventional","Conventional"],["sumo","Sumo"],["romanian","Romanian"],["stiff","Stiff-leg"],["trap","Trap bar"],["goodMorning","Good morning"]),stance,field("start","Start / range",["floor","Floor"],["blocks","Raised / blocks"],["deficit","Deficit"],["hang","From standing"]),field("knees","Knee motion",["natural","Natural"],["more","More knee bend"],["less","Less knee bend"]),field("grip","Grip / straps",["standard","Standard"],["mixed","Mixed"],["hook","Hook"],["straps","Straps"]),side,range],
 fly:[field("path","Arm path",["middle","Across chest"],["high","Low to high"],["low","High to low"]),field("angle","Support angle",["standing","Standing"],["flat","Flat"],["incline","Incline"],["machine","Machine"]),field("elbows","Elbow bend",["soft","Slight bend"],["bent","More bent"]),side,range],
 curl:[grip,field("shoulder","Upper-arm position",["side","By side"],["behind","Behind torso"],["front","In front / preacher"]),field("support","Support",["none","Unsupported"],["supported","Supported"]),side,range],
 triceps:[field("attachment","Attachment",["standard","Standard"],["rope","Rope"],["straight","Straight bar"],["single","Single handle"]),field("shoulder","Upper-arm position",["side","By side"],["overhead","Overhead"],["front","In front"],["behind","Behind torso"]),grip,side,range],
 lunge:[field("stride","Stride",["normal","Normal"],["short","Shorter"],["long","Longer"]),torso,field("support","Support",["none","Unsupported"],["supported","Hand supported"]),range],
 hip:[field("feet","Foot distance",["normal","Normal"],["near","Closer"],["far","Further"]),side,range],
 calf:[field("knees","Knee position",["straight","Nearly straight"],["bent","Bent"]),side,range],
 legcurl:[field("position","Hip position",["seated","Seated"],["lying","Lying"],["standing","Standing"]),side,range],
 legextension:[field("position","Hip position",["seated","Seated"],["reclined","Reclined"]),side,range]
};
const names={
 row:"Seated Cable Row|Wide-grip Cable Row|Single-arm Cable Row|Chest-supported Cable Row|Bent-over Row (Barbell)|Pendlay Row|Underhand Barbell Row|T-bar Row|One-arm Dumbbell Row|Chest-supported Dumbbell Row|Incline Dumbbell Row|Machine Row|Chest-supported Machine Row|High Row (Machine)|Inverted Row|TRX Row",
 pullup:"Pull-up|Neutral-grip Pull-up|Wide-grip Pull-up|Chin-up|Assisted Pull-up|Assisted Chin-up",
 press:"Bench Press (Barbell)|Close-grip Bench Press (Barbell)|Paused Bench Press|Bench Press (Dumbbell)|Floor Press (Dumbbell)|Neutral-grip Dumbbell Press|Incline Bench Press (Dumbbell)|Low Incline Dumbbell Press|Incline Bench Press (Barbell)|Smith Machine Bench Press",
 overhead:"Shoulder Press (Dumbbell)|Arnold Press|Seated Dumbbell Press|Overhead Press (Barbell)|Push Press|Landmine Press|Shoulder Press (Machine)|Smith Machine Shoulder Press",
 squat:"Squat (Barbell)|High-bar Squat|Low-bar Squat|Pause Squat|Front Squat|Box Squat|Goblet Squat|Dumbbell Squat|Sumo Goblet Squat|Hack Squat|Belt Squat|Smith Machine Squat|Bodyweight Squat|Pistol Squat",
 legpress:"Leg Press|Single-leg Press",
 hinge:"Deadlift (Barbell)|Conventional Deadlift|Paused Deadlift|Deficit Deadlift|Romanian Deadlift|Stiff-leg Deadlift|Good Morning (Barbell)|Dumbbell Romanian Deadlift|Single-leg Romanian Deadlift|Dumbbell Deadlift|Sumo Deadlift|Trap Bar Deadlift",
 fly:"Cable Fly|Standing Cable Crossover|Mid Cable Fly|Low-to-high Cable Fly|High-to-low Cable Fly|Dumbbell Fly|Incline Dumbbell Fly|Pec Deck|Machine Chest Fly",
 curl:"Biceps Curl (Dumbbell)|Incline Dumbbell Curl|Concentration Curl|Alternating Dumbbell Curl|Dumbbell Preacher Curl|Biceps Curl (Barbell)|EZ-bar Curl|Barbell Preacher Curl|Drag Curl|Cable Curl|Bayesian Curl|High Cable Curl|Rope Curl|Hammer Curl|Cross-body Hammer Curl|Reverse Curl",
 triceps:"Triceps Pushdown|Rope Pushdown|Straight-bar Pushdown|Single-arm Pushdown|Overhead Cable Triceps Extension|Overhead Triceps Extension|Dumbbell Skull Crusher|Dumbbell Triceps Kickback|Skull Crusher (EZ-bar)|Lying Triceps Extension",
 lunge:"Lunge (Dumbbell)|Bulgarian Split Squat|Reverse Lunge|Walking Lunge|Step-up|Dumbbell Split Squat|Bodyweight Lunge|Bodyweight Split Squat|Lateral Lunge",
 hip:"Hip Thrust|Barbell Glute Bridge|Single-leg Hip Thrust|Glute Bridge|Single-leg Glute Bridge|Frog Pump",
 calf:"Standing Calf Raise|Leg Press Calf Raise|Donkey Calf Raise|Seated Calf Raise|Bodyweight Calf Raise|Single-leg Calf Raise",
 legcurl:"Leg Curl|Seated Leg Curl|Lying Leg Curl|Standing Leg Curl|Single-leg Curl",
 legextension:"Leg Extension|Single-leg Extension"
};
const key=n=>String(n||"").trim().toLowerCase().replace(/[\u2010-\u2015]/g,"-").replace(/\s+/g," ");
const familyMap=new Map(Object.entries(names).flatMap(([id,list])=>list.split("|").map(n=>[key(n),id])));
export const MOVEMENT_VARIANT_NAMES=Object.values(names).flatMap(n=>n.split("|"));
familyMap.set("deadlift","hinge");
familyMap.set("rdl","hinge");
for(const name of ["horizontal row","horizontal rows","horizontal machine row","seated machine row","seated row","cable row","horizontal cable row","low row"])familyMap.set(name,"row");
for(const name of ["ring row","feet-elevated inverted row","archer inverted row","australian pull up","australian pull-up","australian rows","bodyweight row"])familyMap.set(name,"row");
for(const name of ["archer pull-up","chest-to-bar pull-up","commando pull-up","ring pull-up","l-sit pull-up","one-arm pull-up","pull ups","pull-ups","chin ups","chin-ups"])familyMap.set(name,"pullup");
export const movementFamily=name=>familyMap.get(key(name))||null;
export function movementFields(name){const family=movementFamily(name);if(!family)return [];
 // Do not show cable attachment choices for dumbbell, barbell or bodyweight rows.
 return schemas[family].filter(([id])=>id!=="attachment"||family==="row"&&/cable/i.test(name)||family==="triceps"&&/cable|pushdown/i.test(name));
}
export function movementDefaults(name){
 const n=key(name),f=movementFamily(name),v=Object.fromEntries(movementFields(name).map(([id,,opts])=>[id,opts[0][0]]));
 const put=(id,value)=>{if(Object.hasOwn(v,id))v[id]=value};
 if(/neutral-grip|hammer|rope curl/.test(n))put("grip","neutral");
 if(/chin-up|underhand/.test(n)||f==="curl"&&!/reverse curl|hammer|rope curl/.test(n))put("grip","supinated");
 if(/wide-grip/.test(n))put("width","wide");if(/close-grip/.test(n))put("width","narrow");
 if(/single-arm|one-arm|single-leg|pistol/.test(n))put("side","unilateral");if(/alternating/.test(n))put("side","alternating");
 if(f==="row"){if(/chest-supported|incline dumbbell/.test(n))put("support","chest");else if(/one-arm dumbbell/.test(n))put("support","hand");if(/high row/.test(n))put("path","chest");if(/single-arm cable/.test(n))put("attachment","single");}
 if(f==="press"){if(/low incline/.test(n))put("angle","low");else if(/incline/.test(n))put("angle","incline");if(/floor press/.test(n))put("range","shortened");}
 if(f==="overhead"){if(/seated|machine/.test(n))put("support","seated");if(/landmine/.test(n))put("path","forward");}
 if(f==="squat"){if(/low-bar/.test(n))put("position","low");else if(/front squat/.test(n))put("position","front");else if(/goblet|dumbbell/.test(n))put("position","goblet");else if(/hack|belt|smith/.test(n))put("position","machine");else if(/bodyweight|pistol/.test(n))put("position","bodyweight");if(/sumo/.test(n))put("stance","wide");}
 if(f==="hinge"){if(/sumo/.test(n)){put("style","sumo");put("stance","wide")}else if(/romanian|^rdl$/.test(n)){put("style","romanian");put("start","hang");put("knees","less")}else if(/stiff-leg/.test(n)){put("style","stiff");put("start","hang");put("knees","less")}else if(/trap bar/.test(n))put("style","trap");else if(/good morning/.test(n)){put("style","goodMorning");put("start","hang")}if(/deficit/.test(n))put("start","deficit");}
 if(f==="fly"){if(/low-to-high/.test(n))put("path","high");if(/high-to-low/.test(n))put("path","low");if(/incline/.test(n))put("angle","incline");else if(/dumbbell/.test(n))put("angle","flat");else if(/machine|pec deck/.test(n))put("angle","machine");}
 if(f==="curl"){if(/incline|bayesian/.test(n))put("shoulder","behind");if(/preacher|concentration|high cable/.test(n))put("shoulder","front");if(/preacher|concentration/.test(n))put("support","supported");}
 if(f==="triceps"){if(/overhead/.test(n))put("shoulder","overhead");if(/skull crusher|lying/.test(n))put("shoulder","front");if(/kickback/.test(n))put("shoulder","behind");if(/rope/.test(n))put("attachment","rope");if(/straight-bar/.test(n))put("attachment","straight");if(/single-arm/.test(n))put("attachment","single");}
 if(f==="calf"&&/seated/.test(n))put("knees","bent");
 if(f==="legcurl"){if(/lying/.test(n))put("position","lying");if(/standing/.test(n))put("position","standing");}
 return v;
}
export function applyMovementVariant(p,v){
 const f=movementFamily(p.name);if(!f)return p;
 const detail={...p.detail},roles={...p.roles},changes=[];
 const up=(id,baseline=1)=>{detail[id]=Math.min(5,Math.max(baseline,(detail[id]||0)+1))};
 const down=id=>{if(detail[id]>1)detail[id]--};
 const say=(s)=>changes.push(s);
 if(f==="row"){if(v.elbows==="flared"||v.path==="chest"){up("deltRear",3);up("trapMiddle",3);say("Higher pull / flared elbows may bias horizontal shoulder abduction and scapular retraction.");}if(v.elbows==="tucked"&&v.path!=="chest"){up("lats",4);up("teresMajor",2);say("Tucked elbows and a lower path may favour shoulder extension.");}if(v.support==="chest"||v.support==="hand"){down("erectors");if(v.support==="chest"){for(const id of ["gluteMax","bfLong","semiT","semiM","vastLat","vastMed","vastInt","multifidus","rectus","oblique","transverse"])if(detail[id]===1)delete detail[id];for(const group of ["glutes","hamstrings","quads","core"])if(roles[group]===1)delete roles[group];}say("External support may reduce trunk and lower-body stabilisation.");}}
 if(f==="pullup"){if(v.grip==="supinated"){up("biLong",3);up("biShort",3);say("Underhand grip may increase elbow-flexor contribution.");}if(v.posture==="hollow"){up("rectus",2);say("Hollow posture may increase abdominal bracing.");}if(v.posture==="arched"&&v.path==="chest"){up("trapMiddle",2);up("rhomboids",2);say("Chest-to-bar with an arched torso may increase scapular retraction.");}}
 if(f==="press"){if(v.angle==="incline"||v.angle==="low"){up("pecClav",4);up("deltFront",3);down("pecStern");say("Incline changes the pressing angle and may increase clavicular pectoral / anterior shoulder contribution.");}if(v.angle==="decline"){up("pecStern",4);down("deltFront");say("Decline changes the shoulder angle; sternocostal contribution may be relatively greater.");}if(v.width==="narrow"){up("triLateral",3);up("triMedial",3);say("Narrower grip may increase elbow-extension demand; findings vary with load and technique.");}}
 if(f==="overhead"){if(v.support==="standing"){up("rectus",2);say("Standing requires more unsupported trunk stabilisation.");}if(v.path==="forward"){up("pecClav",2);say("An angled press changes shoulder flexion mechanics.");}}
 if(f==="squat"||f==="lunge"){if(v.posture==="lean"){up("gluteMax",4);up("erectors",2);say("Greater forward trunk inclination can shift relative demand towards hip and trunk extensors.");}if(v.posture==="upright"){up("vastLat",4);up("vastMed",4);say("A more upright torso can favour knee extensor demand, depending on knee travel.");}if(v.stride==="long"){up("gluteMax",4);say("Longer stride can alter hip extensor demand.");}if(v.stance==="wide"||v.depth==="deep"){say("Stance and depth change joint mechanics; no isolated muscle bias inferred from these alone.");}}
 if(f==="legpress"){say("Foot position and range recorded; machine geometry and individual joint motion determine relative muscle demand.");}
 if(f==="hinge"){if(v.knees==="more"){up("vastLat",3);up("vastMed",3);up("vastInt",3);say("More knee motion may increase knee extensor contribution.");}if(v.knees==="less"){up("bfLong",4);up("semiT",4);up("semiM",4);say("A straighter-knee hinge may increase hamstring length and relative hip-extension demand.");}if(v.grip==="straps"){down("grip");say("Straps may reduce grip limitation.");}if(v.style==="sumo"||v.style==="trap")say("Stance and bar geometry recorded; no fixed hip-to-knee redistribution assumed from style alone.");}
 if(f==="fly"){if(v.path==="high"||v.angle==="incline"){up("pecClav",4);up("deltFront",2);say("An upward arm path may favour shoulder flexion and clavicular pectoral contribution.");}if(v.path==="low"){up("pecStern",4);say("Downward adduction changes the direction of the pectoral pull.");}}
 if(f==="curl"||f==="row"){if(v.grip==="neutral"||v.grip==="pronated"&&f==="curl"){up("brachioradialis",3);up("brachialis",3);if(f==="curl"){down("biLong");down("biShort");}say("Forearm orientation changes elbow-flexor leverage.");}if(v.grip==="supinated"&&f==="row"){up("biLong",3);up("biShort",3);say("Underhand grip may alter biceps contribution.");}if(f==="curl"&&v.shoulder!=="side")say("Shoulder position changes biceps length; no reliable head-isolation percentage assigned.");}
 if(f==="triceps"){if(v.shoulder==="overhead"){up("triLong",4);say("Overhead shoulder position lengthens the biarticular long head; estimated emphasis may increase.");}}
 if(f==="calf"){if(v.knees==="bent"){up("soleus",4);down("gastMed");down("gastLat");say("Knee flexion shortens gastrocnemius, reducing its relative contribution compared with soleus.");}}
 if(f==="hip"||f==="legcurl"||f==="legextension")say("Position and range recorded; no additional head-specific weighting assumed without more evidence.");
 if(v.side&&v.side!=="bilateral")say("Unilateral execution recorded; no automatic doubling of set volume.");
 if(v.range!=="full")say("Range emphasis recorded, not converted into a numerical stimulus multiplier.");
 return {...p,detail,roles,variant:v,changes};
}
