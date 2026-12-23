import React from "react";
// Original 2D projected skeletal landmarks, in the same coordinate system
// as the muscle maps. These are illustrative, not reconstructed scans.
export const INACTIVE_MUSCLE_OPACITY=.20;
export const INACTIVE_OUTLINE_OPACITY=.90;
export function muscleMaterial(level,colour){
 return {fill:level>0?colour:"#e1e7ed",fillOpacity:level>0?.96:INACTIVE_MUSCLE_OPACITY,stroke:"#f1f5f8",strokeOpacity:level>0?.42:INACTIVE_OUTLINE_OPACITY,strokeWidth:level>0?.65:.72,strokeLinejoin:"round"};
}
const bones=[
 "M28 49 Q34 45 37 52 Q38 57 34 62 L29 99 Q32 106 27 109 Q21 111 21 105 L25 96 28 61 Q23 57 28 49Z",
 "M22 110 Q25 110 25 114 L16 145 13 151 10 148 13 139Z",
 "M27 111 L30 113 21 145 17 151 15 148Z",
 "M72 133 Q60 125 47 132 Q38 138 42 149 Q46 157 54 155 L63 167 72 164 72 155 Q60 147 72 142Z",
 "M52 151 Q58 150 61 156 L57 170 Q53 192 58 215 L61 226 Q58 234 51 230 L48 222 Q52 200 50 181 L46 167 Q43 159 52 151Z",
 "M50 236 Q55 232 59 237 L56 268 56 300 Q52 306 48 300 L50 268Z",
 "M62 241 L64 241 62 272 59 301 57 302 59 270Z",
 "M48 302 Q55 299 59 306 L62 315 Q57 320 43 318 Q39 315 44 311Z",
 "M11 147 Q15 145 19 150 L18 155 15 160 12 162 9 157Z"
];
const sideBones=[
 "M81 49 Q88 46 95 54 L93 66 86 77 78 68Z",
 "M89 62 Q95 60 97 66 L97 99 101 110 Q98 117 92 114 L89 105 88 74Z",
 "M94 115 L98 115 106 148 103 151Z","M100 115 L103 116 111 147 108 150Z",
 "M101 149 Q107 147 112 153 L114 158 109 163 103 161Z",
 "M62 132 Q76 127 89 134 Q94 143 85 155 L79 165 67 161 58 151Q54 140 62 132Z",
 "M73 151 Q80 150 84 158 L81 176 70 217 75 229 Q71 235 63 232 L61 226 66 203 68 175 65 163Z",
 "M61 235 Q65 232 70 236 L69 264 68 300 61 304 59 296 61 267Z",
 "M74 237 L77 239 75 273 71 303 68 305 72 273Z",
 "M60 302 L70 300 74 310 Q77 316 70 318 L42 318 39 315 49 309Z"
];
export function SkeletonUnderlay({side,uid}){
 const fill="url(#"+uid+"bone)",bone=(d,i)=><path key={i} d={d} fill={fill} stroke="#acb9c4" strokeWidth=".4"/>;
 const line=(d,i,w=1.5)=><path key={i} d={d} fill="none" stroke="#bbc8d1" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/>;
 const half=<>{Array.from({length:10},(_,i)=>line("M73 "+(49+i*5.6)+" Q"+(44+i*.22)+" "+(42+i*5.8)+" "+(43+i*.25)+" "+(60+i*5.7)+" Q49 "+(70+i*5.5)+" 71 "+(64+i*5.6),"rib"+i,1.55))}
 {side==="back"?bone("M39 48 Q55 43 64 51 L55 82 43 71Z","scapula"):line("M73 45 Q61 39 48 42 L31 48","clavicle",3)}
 {bones.map(bone)}<ellipse cx="30" cy="53" rx="5" ry="5.7" fill={fill}/><ellipse cx="55" cy="232" rx="5" ry="4" fill={fill}/>
 {Array.from({length:4},(_,i)=>line("M"+(10+i*1.7)+" 154 l"+(-1+i*.3)+" "+(5-i*.2),"finger"+i,.8))}
 </>;
 return <g opacity=".72" pointerEvents="none"><defs><linearGradient id={uid+"bone"}><stop stopColor="#718592"/><stop offset=".48" stopColor="#dce4e9"/><stop offset="1" stopColor="#9cabb7"/></linearGradient></defs>
 {side==="side"?<>{bone("M77 7 Q56 4 55 25 L49 33 55 36 56 42 67 44 67 49 80 48 79 41 Q91 35 90 22 Q90 7 77 7Z","skull")}{line("M79 44 Q84 68 83 92 L86 137","spine",3)}{Array.from({length:10},(_,i)=>line("M83 "+(55+i*5.8)+" Q48 "+(50+i*5.8)+" 51 "+(73+i*5.3)+" Q67 "+(79+i*5.3)+" 81 "+(66+i*5.8),i))}{line("M57 49 Q71 43 89 54","clavicle",3)}{sideBones.map(bone)}</>:<>{bone("M75 7 C65 7 60 16 61 26 L64 33 67 37 83 37 86 33 89 26 C90 16 85 7 75 7Z","skull")}{side==="front"&&<><ellipse cx="68.5" cy="23" rx="3.8" ry="3.2" fill="#334652"/><ellipse cx="81.5" cy="23" rx="3.8" ry="3.2" fill="#334652"/><path d="M75 25 L72.5 30 77.5 30Z" fill="#334652"/></>}{line("M75 38 L75 138","spine",3)}{Array.from({length:23},(_,i)=><rect key={i} x="72.5" y={38+i*4.2} width="5" height="2.5" rx=".6" fill={fill}/>)}{half}<g transform="translate(150 0) scale(-1 1)">{half}</g>{side==="front"&&bone("M72 44 L78 44 79 54 77 77 75 83 73 77 71 54Z","sternum")}</>}
 </g>
}
export function MuscleRelief({id}){return <radialGradient id={id} cx="42%" cy="39%" r="68%"><stop offset="0" stopColor="#fff" stopOpacity=".24"/><stop offset=".48" stopColor="#fff" stopOpacity=".04"/><stop offset=".82" stopColor="#14202c" stopOpacity=".15"/><stop offset="1" stopColor="#101922" stopOpacity=".38"/></radialGradient>}
