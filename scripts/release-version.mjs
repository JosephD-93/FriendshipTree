import {readFileSync,writeFileSync,appendFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
// 153 distinct phone-installable releases existed at the migration cutoff.
export const LAST_LEGACY_SERIAL=153;
const VALID_TAG=/^android-v(4)\.(\d+)\.(\d+)(?:-build-\d+)?$/;
export function releaseSerial(tag){
 const m=VALID_TAG.exec(tag||"");
 if(!m)return null;
 const minor=Number(m[2]),patch=Number(m[3]);
 if(!Number.isSafeInteger(minor)||minor<4||!Number.isInteger(patch)||patch<0||patch>=100)return null;
 const serial=(minor-3)*100+patch;
 return Number.isSafeInteger(serial)&&serial>=154&&serial+4<=2100000000?serial:null;
}
export function versionForSerial(serial){
 if(!Number.isSafeInteger(serial)||serial<154||serial+4>2100000000)throw Error("Invalid release serial");
 return {serial,version:"4."+(3+Math.floor(serial/100))+"."+(serial%100),code:serial+4};
}
export function planRelease(releases,sha){
 if(!Array.isArray(releases)||!(/^[a-f0-9]{40}$/i.test(sha)))throw Error("Invalid release inventory or SHA");
 const entries=releases.filter(r=>!r.draft&&!r.prerelease).map(r=>({r,serial:releaseSerial(r.tag_name)})).filter(x=>x.serial!==null);
 const seen=new Map();
 for(const {r,serial} of entries){
  if(seen.has(serial)&&seen.get(serial)!==r.target_commitish)throw Error("Duplicate release version belongs to different commits");
  seen.set(serial,r.target_commitish);
 }
 const own=entries.filter(x=>x.r.target_commitish===sha).sort((a,b)=>b.serial-a.serial)[0];
 if(own)return {...versionForSerial(own.serial),published:true,tag:own.r.tag_name};
 const max=Math.max(LAST_LEGACY_SERIAL,...entries.map(x=>x.serial));
 return {...versionForSerial(max+1),published:false};
}
export function applyGradleVersion(text,{version,code}){
 if(!/^\s*versionName\s+"\d+\.\d+\.\d+"\s*$/m.test(text)||!/^\s*versionCode\s+\d+\s*$/m.test(text))throw Error("Gradle version fields missing");
 return text.replace(/^(\s*versionName\s+)"\d+\.\d+\.\d+"(\s*)$/m,'$1"'+version+'"'+ '$2').replace(/^(\s*versionCode\s+)\d+(\s*)$/m,(_,a,b)=>a+code+b);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [inventory,sha]=process.argv.slice(2);
 const releases=JSON.parse(readFileSync(inventory,"utf8")).flat();
 const plan=planRelease(releases,sha);
 const file="android/app/build.gradle";
 writeFileSync(file,applyGradleVersion(readFileSync(file,"utf8"),plan));
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,"version="+plan.version+"\npublished="+plan.published+"\n");
 console.log("Build version "+plan.version+" ("+plan.code+")"+(plan.published?" already released":""));
}
