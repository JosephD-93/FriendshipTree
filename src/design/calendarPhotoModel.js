// A capture date is preferred; a journal date is an explicit fallback, never an inferred EXIF timestamp.
export function photoTimestamp(photo){const value=(photo.journalTimeSource?photo.date:"")||photo.captureDate||photo.takenAt||photo.dateTaken||(photo.sourceType==="daily-journal"?photo.date:"");const d=new Date(value);return value&&!Number.isNaN(d.getTime())?d:null}
export function localStamp(d){const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes())}
export function photoDay(photo){const d=photoTimestamp(photo);return d?localStamp(d).slice(0,10):null}
export function photoMinute(photo){if(Number.isFinite(photo.travelView?.minute))return photo.travelView.minute;const d=photoTimestamp(photo);return d?d.getHours()*60+d.getMinutes():null}
export function sortedPhotos(photos){return photos.filter(p=>p.dataUrl&&photoTimestamp(p)).slice().sort((a,b)=>photoTimestamp(a)-photoTimestamp(b))}
export function photoLanes(photos){const ends=[];return sortedPhotos(photos).map(photo=>{const minute=photoMinute(photo),end=minute+120;let lane=ends.findIndex(v=>v<=minute);if(lane<0)lane=ends.length;ends[lane]=end;return {photo,minute,lane}})}
// Read JPEG APP1 EXIF DateTimeOriginal, with bounds checks and either TIFF byte order.
export function jpegCaptureStamp(buffer){
 try{const v=new DataView(buffer);if(v.byteLength<4||v.getUint16(0)!==0xffd8)return "";
 let pos=2;while(pos+4<=v.byteLength){if(v.getUint8(pos)!==255)return "";const marker=v.getUint8(pos+1);if(marker===0xda||marker===0xd9)return "";const len=v.getUint16(pos+2),end=pos+2+len;if(len<2||end>v.byteLength)return "";
 if(marker===0xe1&&len>=16&&v.getUint32(pos+4)===0x45786966&&v.getUint16(pos+8)===0){const base=pos+10,little=v.getUint16(base)===0x4949;if(!little&&v.getUint16(base)!==0x4d4d)return "";const u16=o=>v.getUint16(o,little),u32=o=>v.getUint32(o,little);if(u16(base+2)!==42)return "";
 const find=(offset,tag)=>{const start=base+offset;if(start<base||start+2>end)return null;const n=u16(start);if(start+2+n*12>end)return null;for(let i=0;i<n;i++){const e=start+2+i*12;if(u16(e)===tag)return e}return null};
 const exif=find(u32(base+4),0x8769);if(exif===null)return "";const tag=find(u32(exif+8),0x9003);if(tag===null||u16(tag+2)!==2)return "";const count=u32(tag+4),at=base+u32(tag+8);if(count<19||count>64||at<base||at+count>end)return "";let raw="";for(let i=0;i<19;i++)raw+=String.fromCharCode(v.getUint8(at+i));if(!/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(raw))return "";const stamp=raw.slice(0,10).replaceAll(":","-")+"T"+raw.slice(11);const date=new Date(stamp);return Number.isNaN(date.getTime())||localStamp(date)!==stamp.slice(0,16)?"":stamp;
 }pos=end;}return "";}catch{return ""}
}

// Visual preferences only: no mutation of photo records or capture times.
export const PHOTO_LAYOUT_DEFAULTS={placement:"overlap",overlap:35,angle:6};
export function photoLayout(value){const number=(v,f,max)=>typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(0,v)):f;return {placement:value?.placement==="beside"?"beside":"overlap",overlap:number(value?.overlap,35,75),angle:number(value?.angle,6,12)}}
export function photoAngle(photo,settings){const {angle}=photoLayout(settings);let hash=0;for(const c of String(photo.key??photo.id??photoTimestamp(photo)))hash=(Math.imul(hash,31)+c.charCodeAt(0))|0;return Math.round(((Math.abs(hash)%201)/100-1)*angle*10)/10||0}
export function collageLanes(photos,settings,position=photoMinute){const {overlap}=photoLayout(settings);const step=1-overlap/100;const ends=[];return sortedPhotos(photos).map(photo=>{const minute=position(photo);let lane=ends.findIndex(end=>end<=minute);if(lane<0)lane=ends.length;ends[lane]=minute+120*step;return {photo,minute,lane,angle:photoAngle(photo,settings)}})}

// A file's modification time is never silently presented as capture time.
export function journalPhotoTimeChoices(day,capture,modified,initialTime="",visits=[]){const choices=[];if(capture)choices.push({source:"capture",stamp:capture.slice(0,16),label:"Original capture time"});if(initialTime)choices.push({source:"selected-time",stamp:day+"T"+initialTime,label:"Selected journal time"});for(const v of visits.filter(v=>v.day===day&&v.kind==="stay"&&Number.isInteger(v.start)&&Number.isInteger(v.end)&&v.end>v.start)){const m=Math.min(1439,Math.floor((v.start+v.end)/2));choices.push({source:"venue-estimate",stamp:day+"T"+String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0"),label:"Approximate midpoint of "+v.name+" (not capture metadata)"});}if(modified)choices.push({source:"file-modified",stamp:modified,label:"File last modified (may be receipt/download time)"});return choices;}

 // Actual thumbnail fan. Use available space before introducing overlap,
 // then honour the preferred amount of overlap and bounded rotation.
 export function photoFanLayout(width,height,count,settings){
  const {overlap,angle}=photoLayout(settings),w=Math.max(1,width-12),h=Math.max(1,height-12);
  if(count<=0)return [];
  const n=Math.min(4,count,Math.max(1,Math.floor(w/34)+1)),tile=Math.min(h,w,Math.max(34,w/(1+(n-1)*(1-overlap/100))));
  const step=n===1?0:Math.min(tile+5,(w-tile)/(n-1)),total=tile+step*(n-1);
  return Array.from({length:n},(_,i)=>({left:Math.max(0,(width-total)/2)+step*i,top:Math.max(0,(height-tile)/2),size:tile,angle:n===1?0:(2*i/(n-1)-1)*angle}));
 }
