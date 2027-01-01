import {MUSCLE_GROUPS,muscleProfile,roleWeight} from "./muscleTrainingModel.js";
import {perceivedEffort} from "./setEffortModel.js";
import {validHoldSeconds} from "./calisthenicsModel.js";
export const DEMAND_LEVELS=[["Not recorded","#788491"],["Light / warm","#63b99a"],["Active","#e8a44f"],["Intense","#e85b64"],["Very intense","#a72d67"],["Highest logged demand","#8559bd"]];
const factors={easy:.5,standard:1,hard:1.5,max:2};
const band=(n,thresholds)=>n<=0?0:thresholds.findIndex(t=>n<=t)>=0?thresholds.findIndex(t=>n<=t)+1:5;
function collectDemand(rows,heads=false){const definitions=heads?MUSCLE_GROUPS.flatMap(([, ,members])=>members):MUSCLE_GROUPS;const groups=definitions.map(([id,label])=>({id,label,sets:0,seconds:0,demand:0,rated:0,unrated:0})),byId=new Map(groups.map(g=>[g.id,g])),seen=new Set();
 for(const r of rows){if(r?.type!=="strength"||!r.id||seen.has(r.id)||(!validHoldSeconds(r.holdSeconds)&&(!Number.isInteger(r.reps)||r.reps<1)))continue;seen.add(r.id);const p=muscleProfile(r.name,r.variant,r.emphasis);if(!p)continue;const effort=perceivedEffort(r),factor=factors[effort]??.75;
 for(const [id,n] of Object.entries(heads?p.detail:p.roles)){const g=byId.get(id);if(!g||n<=0)continue;const weight=roleWeight(n);if(validHoldSeconds(r.holdSeconds))g.seconds+=r.holdSeconds*weight;else {g.sets+=weight;g.demand+=weight*factor;}if(effort)g.rated++;else g.unrated++;}
 }
 // Display bands are arbitrary session exposure bins, not calibrated fatigue or recovery estimates.
 return groups.map(g=>({...g,level:Math.max(band(g.demand,[1,3,6,9]),band(g.seconds,[20,60,120,240]))})).sort((a,b)=>b.level-a.level||b.demand-a.demand||b.seconds-a.seconds);}

export const sessionMuscleDemand=rows=>collectDemand(rows,false);
export const sessionMuscleHeadDemand=rows=>collectDemand(rows,true);
export const DEMAND_COLOURS=DEMAND_LEVELS.map(([,colour])=>colour);
