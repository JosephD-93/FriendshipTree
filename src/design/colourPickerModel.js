export const MAX_SAVED_COLOURS=512;
export const MAX_CUSTOM_PALETTES=200;
export function normalizeHex(value){
 if(typeof value!=="string")return null;
 const s=value.trim().replace(/^#/,"");
 if(/^[0-9a-f]{3}$/i.test(s))return "#"+[...s].map(x=>x+x).join("").toUpperCase();
 return /^[0-9a-f]{6}$/i.test(s)?"#"+s.toUpperCase():null;
}
export function normalizeSavedColours(raw){return Array.isArray(raw)?[...new Set(raw.map(normalizeHex).filter(Boolean))].slice(0,MAX_SAVED_COLOURS):[]}
const clamp=n=>Math.min(1,Math.max(0,n));
export function hsvToHex(h,s,v){
 h=((h%360)+360)%360;s=clamp(s);v=clamp(v);
 const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;
 const rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
 return "#"+rgb.map(n=>Math.round((n+m)*255).toString(16).padStart(2,"0")).join("").toUpperCase();
}
export function hexToHsv(raw){
 const hex=normalizeHex(raw)||"#000000", [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
 let h=0;if(d)h=max===r?60*((g-b)/d%6):max===g?60*((b-r)/d+2):60*((r-g)/d+4);
 return {h:(h+360)%360,s:max?d/max:0,v:max};
}
export const PICKER_MODES=["grid","hexagon","gradient"];
export function cyclePicker(mode,step){return PICKER_MODES[(PICKER_MODES.indexOf(mode)+step+3)%3]}
export const gridColours=()=>[
 Array.from({length:10},(_,i)=>hsvToHex(0,0,i/9)),
 Array.from({length:10},(_,i)=>hsvToHex(i*36,1,1)),
 ...[.18,.34,.52,.72,.9].map((s,j)=>Array.from({length:10},(_,i)=>hsvToHex(i*36,s,1-j*.14)))
];
export function hexagonColours(){
 const rows=[];const radius=4;
 for(let r=-radius;r<=radius;r++){
  const row=[];
  for(let q=Math.max(-radius,-r-radius);q<=Math.min(radius,-r+radius);q++){
   const x=q+r/2,y=r*Math.sqrt(3)/2,h=(Math.atan2(y,x)*180/Math.PI+360)%360,dist=Math.sqrt(x*x+y*y)/radius;
   row.push(hsvToHex(h,Math.min(1,dist),1-.45*Math.max(0,(dist-.55)/.45)));
  }
  rows.push(row);
 }
 return rows;
}

// Pointy-top regular hexagons on an axial lattice. Each adjacent pair
// shares exactly one edge; a single SVG scales the entire honeycomb uniformly.
export function hexagonLayout(size=16){
 const radius=4,rows=hexagonColours(),width=9*Math.sqrt(3)*size+4,height=14*size+4,cells=[];
 for(let r=-radius;r<=radius;r++){
  let column=0;
  for(let q=Math.max(-radius,-r-radius);q<=Math.min(radius,-r+radius);q++){
   const x=width/2+Math.sqrt(3)*size*(q+r/2),y=height/2+1.5*size*r;
   const vertices=Array.from({length:6},(_,i)=>{const angle=(60*i-30)*Math.PI/180;return [x+size*Math.cos(angle),y+size*Math.sin(angle)]});
   cells.push({q,r,x,y,color:rows[r+radius][column++],vertices});
  }
 }
 return {width,height,cells};
}
