// Extract explicitly labelled fields; OCR can split labels and values across lines.
// Payment and email timestamps never become ride start/end.
const normalize=s=>String(s).normalize("NFC").trim().toLowerCase();
const labelMap={
 id:["booking id","booking reference","booking code","mã đặt xe","mã chuyến xe","mã đặt chỗ"],service:["service","service type","ride type","dịch vụ","loại dịch vụ"],status:["status","ride status","trạng thái","trạng thái chuyến xe"],
 amount:["total","total fare","amount paid","fare","total paid","tổng cộng","tổng cước","thành tiền","số tiền đã thanh toán"],
 pickupTime:["pickup time","pick-up time","actual pickup time","thời gian đón","giờ đón"],dropTime:["drop-off time","dropoff time","actual drop-off time","thời gian trả khách","giờ trả khách"],paid:["payment time","paid at","thời gian thanh toán","giờ thanh toán"],
 from:["pickup","pick-up","pickup address","pick-up address","điểm đón","địa chỉ đón"],to:["drop-off","dropoff","drop-off address","destination","điểm đến","điểm trả khách","địa chỉ đến"]};
const labels=new Map(Object.entries(labelMap).flatMap(([id,values])=>values.map(v=>[v,id])));
function fields(block){const out={},lines=block.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);for(let i=0;i<lines.length;i++){const l=lines[i],c=l.indexOf(":"),label=normalize(c>=0?l.slice(0,c):l),id=labels.get(label);if(!id||out[id])continue;const value=c>=0?l.slice(c+1).trim():"";const next=lines[i+1]||"",nextLabel=normalize(next.split(":")[0]);if(value)out[id]=value;else if(next&&!labels.has(nextLabel))out[id]=next;}return out;}
function iso(value,zone){if(!value)return undefined;const s=value.trim();if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?$/.test(s))return s;const ymd=s.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/);const dmy=zone==="Asia/Ho_Chi_Minh"?s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/):null;const parts=ymd?[ymd[1],ymd[2],ymd[3],ymd[4],ymd[5],ymd[6]||"00"]:dmy?[dmy[3],dmy[2],dmy[1],dmy[4],dmy[5],dmy[6]||"00"]:null;if(!parts)return undefined;const [y,m,d,h,min,sec]=parts.map(Number),date=new Date(Date.UTC(y,m-1,d));if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d||h>23||min>59||sec>59)return undefined;const pad=n=>String(n).padStart(2,"0");return y+"-"+pad(m)+"-"+pad(d)+"T"+pad(h)+":"+pad(min)+":"+pad(sec);}
export function extractGrabText(text,zone="Asia/Ho_Chi_Minh"){
 const blocks=String(text).trim().split(/\n\s*={3,}\s*\n/);if(!blocks[0]||blocks.length>200)throw Error("Paste up to 200 receipts separated by === lines.");
 return blocks.map(block=>{const f=fields(block),id=f.id,service=f.service||block.match(/\b(GrabBike|GrabCar|GrabTaxi|JustGrab)\b/i)?.[0]||"",s=normalize(f.status||""),status=["completed","hoàn thành","đã hoàn thành"].includes(s)?"completed":["cancelled","canceled","đã hủy","đã huỷ"].includes(s)?"cancelled":["refunded","đã hoàn tiền"].includes(s)?"refunded":"unknown";
 const raw=f.amount||"",match=raw.match(/^(?:VND|₫|đ)\s*([\d,. ]+)$|^([\d,. ]+)\s*(?:VND|₫|đ)$/i),amount=match?Number((match[1]||match[2]).replace(/[,. ]/g,"")):undefined;
 if(!id||!service)throw Error("Receipt needs an explicit booking reference and service. Review unrecognised text manually.");
 return {bookingId:id,service,zone,status,start:iso(f.pickupTime,zone),end:iso(f.dropTime,zone),paidAt:iso(f.paid,zone),from:f.from||"",to:f.to||"",...(Number.isFinite(amount)?{amount,currency:"VND"}:{})};
 });
}
