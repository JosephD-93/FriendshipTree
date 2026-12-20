// File facts are kept separate from the image payload. Do not infer a capture
// date from the import time, a crop's MIME, or a file's modification time.
export const FILE_METADATA_FIELDS=["originalFilename","originalMime","originalLastModified","importedAt","originalSizeBytes","journalTimeSource","originalCaptureDate","photoGpsLat","photoGpsLng","photoCaptureOffset","photoLocationEvidence"];
export function photoFileMetadata(record={}){
  const result={};
  for(const field of FILE_METADATA_FIELDS){
    const value=record?.[field];
    if(typeof value==="string"&&value&&value.length<=1000)result[field]=value;
  }
  return result;
}
export function metadataFromFile(file){
  if(!file)return {};
  const modified=Number(file.lastModified);
  return photoFileMetadata({originalFilename:file.name,originalMime:file.type,originalLastModified:Number.isFinite(modified)&&modified>0?new Date(modified).toISOString():undefined,importedAt:new Date().toISOString(),originalSizeBytes:Number.isSafeInteger(file.size)&&file.size>=0?String(file.size):undefined});
}
export function inspectPhoto(record={}){
  const source=typeof record.dataUrl==="string"?record.dataUrl:"";
  const match=/^data:([^;,]+)(?:;[^,]*)?,/i.exec(source);
  const declared=match?.[1]||"Unknown";
  const base64=!!match&&/;base64,$/i.test(match[0]);
  const payload=match?source.slice(match[0].length):"";
  const clean=base64?payload.replace(/\s/g,""):"";
  const valid=!!clean&&/^[A-Za-z0-9+/]+={0,2}$/.test(clean)&&clean.length%4!==1;
  const storedBytes=valid?Math.floor(clean.replace(/=+$/,"").length*3/4):null;
  let detected="Unknown";
  if(valid){
    try{
      const b=atob(clean.slice(0,64).padEnd(Math.ceil(Math.min(clean.length,64)/4)*4,"="));
      if(b.startsWith("\xff\xd8\xff"))detected="image/jpeg";
      else if(b.startsWith("\x89PNG\r\n\x1a\n"))detected="image/png";
      else if(b.startsWith("GIF87a")||b.startsWith("GIF89a"))detected="image/gif";
      else if(b.startsWith("RIFF")&&b.slice(8,12)==="WEBP")detected="image/webp";
      else if(b.startsWith("BM"))detected="image/bmp";
      else if(b.slice(4,8)==="ftyp"){
        const brand=b.slice(8,12);
        if(["avif","avis"].includes(brand))detected="image/avif";
        else if(["heic","heix","hevc","hevx","heim","heis"].includes(brand))detected="image/heic";
        else if(["mif1","msf1"].includes(brand))detected="image/heif";
      }
    }catch{}
  }
  const key=record.syncOriginalKey||record.key||record.nodeId||"";
  const stamp=typeof key==="string"?key.match(/_(\d{13})_[a-z0-9]+$/i):null;
  const imported=record.importedAt||(stamp?new Date(Number(stamp[1])).toISOString():"");
  let diagnosis="The stored image could not be displayed. Its format may be unsupported or the image data may be damaged.";
  if(!source)diagnosis="No image data is present in this record.";
  else if(base64&&!valid)diagnosis="The stored base64 image data appears incomplete or invalid.";
  else if(detected!=="Unknown"&&declared!=="Unknown"&&detected!==declared)diagnosis="The declared image type does not match the file signature. This may prevent decoding.";
  return {filename:record.originalFilename||"",originalMime:record.originalMime||"",originalSize:record.originalSizeBytes||"",modified:record.originalLastModified||"",imported,capture:record.captureDate||record.takenAt||record.dateTaken||"",recordDate:record.date||"",recordDateLabel:record.sourceType==="daily-journal"?"Journal date":"Saved record date",declared,detected,storedBytes,key,sourceType:record.sourceType||"",diagnosis};
}
