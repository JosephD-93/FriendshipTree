import {olympicLift,olympicFields,olympicDefaults,applyOlympicVariant,OLYMPIC_ALIASES} from "./olympicWeightlifting.js";
import {movementFields,movementDefaults,applyMovementVariant} from "./movementVariants.js";
// Technique descriptors and conservative biomechanical hypotheses, not EMG coefficients.
// Grip-width studies: https://pubmed.ncbi.nlm.nih.gov/24662157/
// Orientation: https://pubmed.ncbi.nlm.nih.gov/20543740/
// Grip/trunk angle: https://pubmed.ncbi.nlm.nih.gov/40981044/
export const PULLDOWN_FIELDS=[
 ["attachment","Attachment",[["straight","Straight bar"],["wideBar","Wide bar"],["vHandle","Narrow V handle"],["neutralBar","Neutral-grip bar"],["single","Single handle"]]],
 ["width","Grip width",[["narrow","Narrow"],["medium","Shoulder width"],["wide","Wide"],["single","Single arm"]]],
 ["grip","Grip",[["pronated","Overhand"],["neutral","Neutral"],["supinated","Underhand"]]],
 ["path","Pull path",[["chest","Chest"],["sternum","Lower chest"],["abdomen","Upper abdomen"],["navel","Belly button"]]],
 ["posture","Torso",[["upright","Upright"],["hollow","Hollow / braced"],["lean","Slight lean"],["arched","Arched / leaning back"]]],
 ["elbows","Elbow path",[["natural","Natural"],["tucked","Tucked"],["flared","Flared"]]],
 ["range","Range",[["full","Full comfortable range"],["lengthened","Lengthened emphasis"],["shortened","Shortened emphasis"]]]
];
export const isPulldown=name=>/^(?:(?:wide-grip|neutral-grip|close-grip|single-arm) )?lat pull\s?down$/i.test(String(name||"").trim());
const base={attachment:"straight",width:"medium",grip:"pronated",path:"chest",posture:"upright",elbows:"natural",range:"full"};
export function defaultPulldown(name){return {...base,...(/^wide-grip/i.test(name)?{attachment:"wideBar",width:"wide"}:/^neutral-grip/i.test(name)?{attachment:"neutralBar",grip:"neutral"}:/^close-grip/i.test(name)?{attachment:"vHandle",width:"narrow",grip:"neutral"}:/^single-arm/i.test(name)?{attachment:"single",width:"single",grip:"neutral"}:{})};}
const olympicName=name=>OLYMPIC_ALIASES.find(([alias])=>alias.toLowerCase()===String(name||"").trim().toLowerCase())?.[1]||name;
export const variantFields=name=>isPulldown(name)?PULLDOWN_FIELDS:olympicLift(olympicName(name))?olympicFields(olympicName(name)):movementFields(name);
export const supportsVariant=name=>variantFields(name).length>0;
export const defaultVariant=name=>isPulldown(name)?defaultPulldown(name):olympicLift(olympicName(name))?olympicDefaults(olympicName(name)):movementDefaults(name);
export const CONTRACTION_FOCUS=["balanced","eccentric","concentric","isometric"];
export const validTempo=value=>typeof value==="string"&&/^(?:[0-9]|1[0-9]|20)(?:-(?:[0-9]|1[0-9]|20)){3}$/.test(value)&&value!=="0-0-0-0";
export function normalizeVariant(name,value){
 const fields=variantFields(name);
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 if(!fields.length&&!Object.hasOwn(value,"tempo")&&!Object.hasOwn(value,"focus"))return null;
 if(Object.keys(value).some(k=>k!=="tempo"&&k!=="focus"&&!fields.some(f=>f[0]===k)))return null;
 if(Object.hasOwn(value,"tempo")&&!validTempo(value.tempo))return null;
 if(Object.hasOwn(value,"focus")&&!CONTRACTION_FOCUS.includes(value.focus))return null;
 const out={...defaultVariant(name),...value};
 if(fields.some(([id,,options])=>!options.some(([v])=>v===out[id])))return null;
 return out;
}
export function validateExerciseVariant(row){
 if(row.variant!==undefined){const v=normalizeVariant(row.name,row.variant);const legacyRhythmOnly=(olympicLift(olympicName(row.name))||/^(deadlift|rdl)$/i.test(String(row.name).trim()))&&Object.keys(row.variant||{}).length>0&&Object.keys(row.variant||{}).every(k=>k==="tempo"||k==="focus");if(!v||!legacyRhythmOnly&&variantFields(row.name).some(([id])=>row.variant[id]!==v[id]))throw Error("Invalid exercise variation");}
 return row;
}
export function changeVariant(name,current,id,value){
 const next=normalizeVariant(name,{...defaultVariant(name),...current,[id]:value});
 if(!next)throw Error("Invalid variation");
 if(id==="attachment"&&isPulldown(name)){
  if(value==="vHandle")Object.assign(next,{width:"narrow",grip:"neutral"});
  if(value==="wideBar")Object.assign(next,{width:"wide",grip:"pronated"});
  if(value==="straight")Object.assign(next,{width:"medium",grip:"pronated"});
  if(value==="neutralBar")Object.assign(next,{width:"medium",grip:"neutral"});
  if(value==="single")Object.assign(next,{width:"single",grip:"neutral"});
 }
 if(id==="attachment"&&!isPulldown(name)){
 if(value==="vHandle"){if("width" in next)next.width="narrow";if("grip" in next)next.grip="neutral";}
 if(value==="neutralBar"&&"grip" in next)next.grip="neutral";
 if(value==="single"&&"side" in next)next.side="unilateral";
 }
 return normalizeVariant(name,next)||next;
}
export const variantKey=(name,v)=>{const n=normalizeVariant(name,v);return n?[...variantFields(name).map(([id])=>n[id]),...(n.tempo?["tempo:"+n.tempo]:[]),...(n.focus?["focus:"+n.focus]:[])].join("|"):""};
export function variantLabel(name,v){const n=normalizeVariant(name,v);return n?[...variantFields(name).slice(0,5).map(([id,,options])=>options.find(x=>x[0]===n[id])?.[1]),n.tempo,n.focus].filter(Boolean).join(" · "):"Unspecified technique";}
export function pulldownProfile(baseProfile,variant){
 if(!baseProfile||!isPulldown(baseProfile.name)||!variant)return baseProfile;
 const v=normalizeVariant(baseProfile.name,variant);if(!v)return baseProfile;
 const detail={...baseProfile.detail,teresMajor:3,deltRear:2,trapMiddle:2,rhomboids:2},roles={...baseProfile.roles},changes=[];
 // Do not shift lats solely due to width; small role changes reflect joint paths.
 const rowLike=(["abdomen","navel"].includes(v.path)&&["lean","arched"].includes(v.posture));
 if(rowLike){detail.deltRear=3;detail.trapMiddle=3;detail.rhomboids=3;changes.push("Lower pull path with torso lean is more row-like; posterior shoulder and scapular retraction contribution may increase.");}
 if(v.posture==="arched"){detail.erectors=2;changes.push("Arched torso may increase trunk extensor support.");}
 if(v.posture==="hollow"){detail.rectus=2;detail.oblique=1;changes.push("Braced hollow posture may increase abdominal support.");}
 if(v.elbows==="tucked"){detail.teresMajor=4;changes.push("Tucked elbows favour a shoulder-extension path; teres major may contribute more.");}
 if(v.elbows==="flared"){detail.deltRear=Math.max(detail.deltRear,3);changes.push("Flared elbow path may increase posterior shoulder contribution.");}
 if(v.grip==="supinated"){detail.biLong=4;detail.biShort=4;changes.push("Underhand grip changes elbow-flexor mechanics; the estimated biceps role is modestly increased.");}
 if(v.grip==="neutral"){detail.brachioradialis=3;changes.push("Neutral grip may alter elbow-flexor contribution.");}
 if(v.width==="wide"||v.width==="narrow")changes.push("Grip width alone does not reliably establish a large change in lat activation.");
 if(v.range!=="full")changes.push("Range emphasis recorded; no numerical muscle adjustment is assumed.");
 for(const [group,heads] of Object.entries({back:["lats","teresMajor","trapLower","trapMiddle","rhomboids","erectors"],shoulders:["deltRear"],biceps:["biLong","biShort","brachialis","brachioradialis"],core:["rectus","oblique"]})){const n=Math.max(roles[group]||0,...heads.map(h=>detail[h]||0));if(n>0)roles[group]=n;}
 return {...baseProfile,roles,detail,variant:v,changes};
}

export function variantProfile(profile,variant){if(!profile||!variant)return profile;const v=normalizeVariant(profile.name,variant);if(!v)return profile;return isPulldown(profile.name)?pulldownProfile(profile,v):olympicLift(profile.name)?applyOlympicVariant(profile,v):applyMovementVariant(profile,v);}
