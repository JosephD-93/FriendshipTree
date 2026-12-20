// Read only bounded JPEG APP1 TIFF metadata; missing or malformed metadata stays unknown.
export function jpegPhotoDetails(buffer){
 try{
  const v=new DataView(buffer);if(v.byteLength<4||v.getUint16(0)!==0xffd8)return {};
  for(let pos=2;pos+4<=v.byteLength;){
   if(v.getUint8(pos)!==255)return {};const marker=v.getUint8(pos+1);if(marker===0xda||marker===0xd9)return {};if(marker===255){pos++;continue;}
   const len=v.getUint16(pos+2),end=pos+2+len;if(len<2||end>v.byteLength)return {};
   if(marker===0xe1&&len>=16&&v.getUint32(pos+4)===0x45786966&&v.getUint16(pos+8)===0){
    const base=pos+10,order=v.getUint16(base),little=order===0x4949;if(order!==0x4949&&order!==0x4d4d)return {};
    const u16=o=>v.getUint16(o,little),u32=o=>v.getUint32(o,little),inside=(o,n)=>o>=base&&o+n<=end;
    if(!inside(base,8)||u16(base+2)!==42)return {};
    const find=(offset,tag)=>{const start=base+offset;if(!inside(start,2))return null;const n=u16(start);if(n>4096||!inside(start+2,n*12))return null;for(let i=0;i<n;i++){const e=start+2+i*12;if(u16(e)===tag)return e;}return null;};
    const pointer=e=>e!==null&&u16(e+2)===4&&u32(e+4)===1?u32(e+8):null;
    const ascii=e=>{if(e===null||u16(e+2)!==2)return "";const n=u32(e+4),at=n<=4?e+8:base+u32(e+8);if(!n||n>128||!inside(at,n))return "";let s="";for(let i=0;i<n&&v.getUint8(at+i)!==0;i++)s+=String.fromCharCode(v.getUint8(at+i));return s.trim();};
    const rationals=e=>{if(e===null||u16(e+2)!==5||u32(e+4)!==3)return null;const at=base+u32(e+8);if(!inside(at,24))return null;const values=[];for(let i=0;i<3;i++){const den=u32(at+i*8+4);if(!den)return null;values.push(u32(at+i*8)/den);}return values;};
    const root=u32(base+4),exif=pointer(find(root,0x8769)),gps=pointer(find(root,0x8825)),out={};
    if(exif!==null){const raw=ascii(find(exif,0x9003)),offset=ascii(find(exif,0x9011));if(/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)){const stamp=raw.slice(0,10).replaceAll(":","-")+"T"+raw.slice(11),d=new Date(stamp+"Z");if(Number.isFinite(+d)&&d.toISOString().slice(0,19)===stamp)out.captureDate=stamp;}if(out.captureDate&&/^[+-](?:0\d|1[0-4]):[0-5]\d$/.test(offset))out.captureOffset=offset;}
    if(gps!==null){const lat=rationals(find(gps,2)),lng=rationals(find(gps,4)),ns=ascii(find(gps,1)),ew=ascii(find(gps,3));const valid=(a,max)=>a&&a[0]<=max&&a[1]<60&&a[2]<60&&a[0]+a[1]/60+a[2]/3600<=max;const degrees=a=>a[0]+a[1]/60+a[2]/3600;if(valid(lat,90)&&valid(lng,180)&&["N","S"].includes(ns)&&["E","W"].includes(ew)){out.lat=degrees(lat)*(ns==="S"?-1:1);out.lng=degrees(lng)*(ew==="W"?-1:1);}}
    return out;
   }
   pos=end;
  }
 }catch{}
 return {};
}
export function photoDetailsFromDataUrl(url){try{if(typeof url!=="string"||!/^data:image\/(?:jpeg|jpg);base64,/i.test(url))return {};const body=url.slice(url.indexOf(",")+1,url.indexOf(",")+1+1398100),bytes=Uint8Array.from(atob(body.slice(0,body.length-body.length%4)),c=>c.charCodeAt(0));return jpegPhotoDetails(bytes.buffer);}catch{return {};}}
export function embeddedPhotoFields(details){return {...(details.captureDate?{originalCaptureDate:details.captureDate}:{}),...(details.captureOffset?{photoCaptureOffset:details.captureOffset}:{}),...(Number.isFinite(details.lat)&&Number.isFinite(details.lng)?{photoGpsLat:String(details.lat),photoGpsLng:String(details.lng)}:{})};}
export function originalPhotoInstant(photo){const raw=photo.originalCaptureDate;if(typeof raw!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw))return null;const offset=photo.photoCaptureOffset||"",d=new Date(raw+offset);return Number.isFinite(+d)?d:null;}
export function photoGps(photo){if(typeof photo.photoGpsLat!=="string"||!photo.photoGpsLat.trim()||typeof photo.photoGpsLng!=="string"||!photo.photoGpsLng.trim())return null;const lat=Number(photo.photoGpsLat),lng=Number(photo.photoGpsLng);return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null;}
