import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {APP_ICONS,DEFAULT_APP_ICON,normalizeAppIcon} from "./appIconModel.js";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const root="../../android/app/src/main/";
test("three valid launcher icons with Hero as the fallback",()=>{
 assert.deepEqual(APP_ICONS.map(x=>x.id),["hero","mind","side"]);
 assert.equal(DEFAULT_APP_ICON,"hero");
 for(const choice of APP_ICONS)assert.equal(normalizeAppIcon(choice.id),choice.id);
 for(const value of [null,undefined,"other","__proto__"])assert.equal(normalizeAppIcon(value),"hero");
});
test("launcher aliases match the three visual assets and keep the real activity enabled",()=>{
 const manifest=read(root+"AndroidManifest.xml");
 const native=read(root+"java/io/github/josephd93/friendshiptree/AppIconPlugin.java");
 const activity=read(root+"java/io/github/josephd93/friendshiptree/MainActivity.java");
 assert.equal((manifest.match(/android.intent.category.LAUNCHER/g)||[]).length,3);
 for(const {id,alias} of APP_ICONS){
  assert.ok(manifest.includes('android:name=".'+alias+'" android:targetActivity=".MainActivity" android:enabled="'+(id==="hero")+'"'));
  assert.ok(manifest.includes('android:icon="@mipmap/ft_logo_'+id+'"'));
  assert.ok(native.includes('"'+alias+'"'));
  assert.ok(read("./app-icons/"+id+".svg").includes("<svg"));
  assert.ok(read(root+"res/mipmap-anydpi-v26/ft_logo_"+id+".xml").includes("@drawable/ft_logo_"+id+"_foreground"));
  assert.ok(read(root+"res/drawable/ft_logo_"+id+"_foreground.xml").includes("<vector"));
 }
 assert.ok(manifest.includes('android:name=".MainActivity"'));
 assert.ok(native.includes("PackageManager.DONT_KILL_APP"));
 assert.ok(activity.includes("registerPlugin(AppIconPlugin.class)"));
 assert.ok(read("./AppearanceSettings.jsx").includes("<AppIconSettings palette={p}/>"));
});
