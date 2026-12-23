import React from "react";
// Field-specific line icons. The selected value is always shown as text.
// Distinct attachment / grip / position variants change the icon where useful.
export function AttachmentTechniqueIcon({field,value}){
 const paths={
 attachment:value==="vHandle"?["M5 5l7 8 7-8","M8 16h8"]:value==="rope"?["M12 3v8m0 0-6 8m6-8 6 8","M4 20h4m8 0h4"]:value==="single"?["M12 3v4","M8 7h8l-4 11z"]:["M3 9h18","M5 6v6m14-6v6","M12 3v6"],
 width:["M3 12h18M3 12l4-4m-4 4 4 4m14-4-4-4m4 4-4 4",value==="narrow"?"M9 5v4m6-4v4":"M5 5v4m14-4v4"],
 grip:value==="supinated"?["M4 14h16M7 14V7m3 7V5m4 9V5m3 9V7","M7 14v4h10v-4"]:value==="neutral"?["M9 4v16m6-16v16M5 10h14"]:["M4 10h16M7 10v7m3-7v9m4-9v9m3-9v7","M7 10V6h10v4"],
 path:["M5 4h14M12 4v15m0 0-4-4m4 4 4-4"],
 posture:value==="lean"||value==="arched"?["M9 5l6 13m-5-8-5 5m10 3h5"]:["M12 5v13m-6-6 6-3 6 3m-6 6-4 3m4-3 4 3"],
 elbows:["M5 5l7 7-5 7m12-14-7 7 5 7"],
 range:["M7 3v18m0-18-3 3m3-3 3 3m-3 15-3-3m3 3 3-3","M14 6h5m-5 12h5"],
 stance:["M5 4v16m14-16v16M9 12h6"],
 feet:["M6 5l-2 11 5 2 3-10zm12 0 2 11-5 2-3-10z"],
 angle:value==="flat"?["M3 15h18M6 15v5m12-5v5"]:value==="decline"?["M3 8l18 8M6 10v10m12-5v5"]:["M3 16l18-10M6 14v6m12-12v12"],
 support:["M5 4v12h14v4M5 16v4M5 11h10"],
 side:value==="unilateral"?["M12 4v16M4 8h6m-6 4h6m-6 4h6"]:["M12 4v16M4 8h6m-6 4h6m-6 4h6m4-8h6m-6 4h6m-6 4h6"],
 knees:value==="bent"||value==="more"?["M5 4l9 8-6 8"]:["M9 4l4 8-2 8"],
 depth:["M5 5v14h14m-5-12v10m-3-3 3 3 3-3"],
 position:["M5 5h14M12 5v15M8 12h8"],
 shoulder:["M4 13h7l5-7m-5 7 7 4"],
 style:["M4 6l8 6 8-6M12 12v8"],
 start:["M4 18h16M12 18V5m-4 4 4-4 4 4"],
 stride:["M3 17h18M6 12l-3 5 3 3m12-8 3 5-3 3"]
 };
 return <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{(paths[field]||["M4 6h16M4 12h16M4 18h16","M8 4v4m8 2v4m-6 2v4"]).map((d,i)=><path d={d} key={i}/>)}</svg>;
}
