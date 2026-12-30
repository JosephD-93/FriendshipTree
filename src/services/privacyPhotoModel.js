export const PRIVATE_PHOTO_LIMIT=20*1024*1024;
export function privatePhotoValue({dataUrl,day,caption=""}){
 if(typeof dataUrl!=="string"||!/^data:image\/(?:jpeg|png|webp|gif|avif|heic|heif|bmp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(dataUrl)||dataUrl.length>Math.ceil(PRIVATE_PHOTO_LIMIT*4/3)+128)throw Error("Choose a supported image up to 20 MB.");
 if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error("Choose a valid date.");
 return {dataUrl,day,caption:String(caption).slice(0,500)};
}
