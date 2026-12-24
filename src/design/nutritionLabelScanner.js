import {Capacitor,registerPlugin} from "@capacitor/core";
const scanner=registerPlugin("BloodDocumentScan");
// Reuse the existing local ML Kit scanner without adding a second model.
export const nutritionScannerAvailable=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("BloodDocumentScan");
export async function prepareNutritionScanner({download=true}={}){
 if(!nutritionScannerAvailable())throw Error("Photo recognition requires the Android app");
 return scanner.prepare({download});
}
export async function readNutritionPhoto(file){
 if(!file||!/^image\//i.test(file.type)&&!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name||""))throw Error("Choose a photo of a nutrition label");
 if(!file.size||file.size>12*1024*1024)throw Error("Choose an image up to 12 MB");
 const setup=await prepareNutritionScanner();
 if(!setup.ready)throw Error("Scanner model is downloading. Check the scanner again when online, then select your photo again.");
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error("Could not read photo"));reader.onload=()=>{const data=String(reader.result||"");const i=data.indexOf(",");if(i<0)reject(Error("Invalid photo"));else resolve(data.slice(i+1))};reader.readAsDataURL(file)});
 const result=await scanner.scan({base64,kind:"image"});
 if(typeof result?.text!=="string"||!result.text.trim()||result.text.length>200000)throw Error("No readable label text found");
 return result.text;
}
