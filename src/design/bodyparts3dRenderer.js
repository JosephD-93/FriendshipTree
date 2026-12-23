import {meshNormals} from "./bodyparts3dPack.js";
// Real indexed triangle meshes; no external runtime or CDN dependency.
const V="#version 300 es\nin vec3 position;in vec3 normal;uniform vec3 centre;uniform float radius;uniform vec2 angle;uniform vec2 scale;out vec3 N;vec3 spin(vec3 p){float c=cos(angle.x),s=sin(angle.x),d=cos(angle.y),t=sin(angle.y);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);return vec3(p.x,d*p.y-t*p.z,t*p.y+d*p.z);}void main(){vec3 p=spin((position-centre)/radius);N=spin(normal);gl_Position=vec4(p.xy*scale,-p.z*.8,1.);}";
const F="#version 300 es\nprecision highp float;in vec3 N;uniform vec4 colour;uniform float selected;out vec4 outColour;void main(){vec3 n=normalize(N);float lit=.46+.54*max(0.,dot(n,normalize(vec3(-.4,.65,1.))));float rim=pow(1.-abs(n.z),3.);float edge=max(rim*.8,selected*rim);vec3 rgb=mix(colour.rgb*lit,vec3(.95,.97,1.),edge);outColour=vec4(rgb,max(colour.a,edge*.9));}";
function compile(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err||"3D shader could not compile");}return s;}
function rgb(hex){return [1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)/255);}
export function createAnatomyRenderer(canvas,pack){
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});if(!gl)throw Error("WebGL2 is unavailable on this device");
 const vs=compile(gl,gl.VERTEX_SHADER,V),fs=compile(gl,gl.FRAGMENT_SHADER,F),p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error("3D shader could not link");}
 const loc=Object.fromEntries(["centre","radius","angle","scale","colour","selected"].map(k=>[k,gl.getUniformLocation(p,k)]));
 const pos=gl.getAttribLocation(p,"position"),norm=gl.getAttribLocation(p,"normal"),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],meshes=[];
 try{
 for(const m of pack.meshes){
  const v=new Float32Array(m.v),i=new Uint32Array(m.i),n=meshNormals(v,i),low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  for(let j=0;j<v.length;j++){let k=j%3;min[k]=Math.min(min[k],v[j]);max[k]=Math.max(max[k],v[j]);low[k]=Math.min(low[k],v[j]);high[k]=Math.max(high[k],v[j]);}
  const vao=gl.createVertexArray(),buffers=[];gl.bindVertexArray(vao);
  for(const [data,attr] of [[v,pos],[n,norm]]){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,3,gl.FLOAT,false,0,0);}
  const ib=gl.createBuffer();buffers.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,i,gl.STATIC_DRAW);
  meshes.push({id:m.id,role:m.role,vao,buffers,count:i.length,centre:low.map((v,k)=>(v+high[k])/2)});
 }
 }catch(e){for(const m of meshes){m.buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(m.vao);}gl.deleteProgram(p);throw e;}
 const centre=min.map((v,k)=>(v+max[k])/2),radius=Math.max(1,Math.hypot(...max.map((v,k)=>(v-min[k])/2)));
 gl.bindVertexArray(null);
 function draw({yaw=0,pitch=0,zoom=1,bones=true,selected=null,levels={},colours=[],inactive=.2}={}){
  if(gl.isContextLost())return;
  const dpr=Math.min(2,globalThis.devicePixelRatio||1),width=Math.max(1,Math.round(canvas.clientWidth*dpr)),height=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform3fv(loc.centre,centre);gl.uniform1f(loc.radius,radius);gl.uniform2f(loc.angle,yaw,pitch);
  const aspect=width/height;gl.uniform2f(loc.scale,zoom*Math.min(1,1/aspect),zoom*Math.min(1,aspect));
  const z=m=>{const [x,y,v]=m.centre.map((a,k)=>a-centre[k]);return (-Math.sin(yaw)*x+Math.cos(yaw)*v)*Math.cos(pitch)+y*Math.sin(pitch);};
  const visible=meshes.filter(m=>m.role!=="bone"||bones),opaque=visible.filter(m=>m.role==="bone"||(levels[m.role]||0)>0),faded=visible.filter(m=>!opaque.includes(m)).sort((a,b)=>z(a)-z(b));
  function paint(m){const level=levels[m.role]||0,hex=m.role==="bone"?"#c5cdd2":level>0?(colours[level]||"#e65a61"):"#e1e7ed";gl.uniform4fv(loc.colour,[...rgb(hex),m.role==="bone"?1:level>0?.96:inactive]);gl.uniform1f(loc.selected,m.role===selected?1:0);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);}
  gl.depthMask(true);opaque.forEach(paint);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);faded.forEach(paint);gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.bindVertexArray(null);
 }
 return {draw,dispose(){for(const m of meshes){m.buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(m.vao);}gl.deleteProgram(p);}};
}
