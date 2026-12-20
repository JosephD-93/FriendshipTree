export const ZONE_KEY="ft_heart_zone_calibration_v1",ZONE_EVENT="ft-heart-zone-calibration";
export const ZONE_SOURCES={hrr:"https://pubmed.ncbi.nlm.nih.gov/21694556/",estimate:"https://pubmed.ncbi.nlm.nih.gov/11153730/",talk:"https://pubmed.ncbi.nlm.nih.gov/15354048/"};
const valid=(v,lo,hi)=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi;
const number=v=>v==null||v===""?NaN:Number(v);
export function zoneCalibration(raw={}){
 const method=raw.method==="talk"?"talk":"hrr";
 if(method==="talk"){const comfortable=number(raw.comfortable),equivocal=number(raw.equivocal);return valid(comfortable,40,240)&&valid(equivocal,40,250)&&equivocal>comfortable?{method,comfortable,equivocal,modality:String(raw.modality||"").trim().slice(0,80)}:null;}
 const resting=number(raw.resting),age=number(raw.age),source=raw.source==="estimated"?"estimated":"measured",maximum=source==="estimated"&&valid(age,18,90)?208-.7*age:number(raw.maximum);
 if(!valid(resting,30,120)||!valid(maximum,100,250)||maximum-resting<20||source==="estimated"&&!valid(age,18,90))return null;
 return {method,resting,maximum,source,...(source==="estimated"?{age}:{})};
}
export function readZoneCalibration(storage){try{return zoneCalibration(JSON.parse(storage.getItem(ZONE_KEY)||"null")||{})}catch{return null}}
export function zoneBands(raw){const c=zoneCalibration(raw||{});if(!c)return [];
 const colors=["#8796a0","#70b1cf","#69b99a","#d4af70","#ad91d1"];
 if(c.method==="talk")return [{id:"comfortable",label:"At/below comfortable",lo:null,hi:c.comfortable,inclusive:true,color:colors[1]},{id:"transition",label:"Speech transition",lo:c.comfortable,hi:c.equivocal,color:colors[3]},{id:"above",label:"At/above equivocal",lo:c.equivocal,hi:null,color:colors[4]}];
 const thresholds=[.30,.40,.60,.90].map(p=>c.resting+(c.maximum-c.resting)*p);
 return ["Very light","Light","Moderate","Vigorous","Near maximal"].map((label,i)=>({id:"z"+i,label,lo:i?thresholds[i-1]:null,hi:i<4?thresholds[i]:null,color:colors[i]}));
}
export function zoneOf(bpm,bands){return bands.find(b=>(b.lo==null||bpm>=b.lo)&&(b.hi==null||(b.inclusive?bpm<=b.hi:bpm<b.hi)))?.id||null;}
// No extrapolation at ends. Assign halves of short intervals to adjacent samples.
// Ambiguous simultaneous values invalidate the timestamp; no bridge across it.
// Rounded 1-bpm histogram permits later reclassification without storing a trace.
export function exerciseTimeHistogram(points,start,end,maxGapMs=30000){
 const byTime=new Map();for(const p of points||[]){if(!valid(p?.v,20,260)||!valid(p?.t,start,end))continue;const bpm=Math.round(p.v);if(byTime.has(p.t)&&byTime.get(p.t)!==bpm)byTime.set(p.t,null);else if(!byTime.has(p.t))byTime.set(p.t,bpm);}
 const rows=[...byTime].sort((a,b)=>a[0]-b[0]),secondsByBpm={};let coveredSeconds=0;
 for(let i=1;i<rows.length;i++){const [a,av]=rows[i-1],[b,bv]=rows[i],delta=b-a;if(av===null||bv===null||delta<=0||delta>maxGapMs)continue;const half=delta/2000;secondsByBpm[av]=(secondsByBpm[av]||0)+half;secondsByBpm[bv]=(secondsByBpm[bv]||0)+half;coveredSeconds+=2*half;}
 return {secondsByBpm,coveredSeconds,sessionSeconds:Math.max(0,(end-start)/1000)};
}
export function zoneSummary(histogram,calibration){const bands=zoneBands(calibration),c=zoneCalibration(calibration||{});if(!histogram||!bands.length||!c)return null;const rows=bands.map(b=>({...b,seconds:0}));let aboveMaximum=0,covered=0;for(const [key,seconds] of Object.entries(histogram.secondsByBpm||{})){const bpm=Number(key);if(!valid(bpm,20,260)||!valid(seconds,0,86400))continue;const row=rows.find(b=>b.id===zoneOf(bpm,bands));if(row){row.seconds+=seconds;covered+=seconds;if(c.method==="hrr"&&bpm>c.maximum)aboveMaximum+=seconds;}}return {rows,covered,unknown:Math.max(0,histogram.sessionSeconds-covered),total:histogram.sessionSeconds,aboveMaximum};}
