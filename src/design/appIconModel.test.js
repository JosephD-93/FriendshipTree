import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {APP_ICONS,DEFAULT_APP_ICON,normalizeAppIcon,appIconDetails,iconsForShape,APP_ICON_SHAPES} from "./appIconModel.js";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const root="../../android/app/src/main/";
test("six valid launcher icons with Hero as the fallback",()=>{
 assert.deepEqual(APP_ICONS.map(x=>x.id),["hero","mind","side","hero_circle","mind_circle","side_circle"]);
 assert.equal(DEFAULT_APP_ICON,"hero");
 for(const choice of APP_ICONS)assert.equal(normalizeAppIcon(choice.id),choice.id);
 for(const value of [null,undefined,"other","__proto__"])assert.equal(normalizeAppIcon(value),"hero");
});
test("launcher aliases match the six visual assets and keep the real activity enabled",()=>{
 const manifest=read(root+"AndroidManifest.xml");
 const native=read(root+"java/io/github/josephd93/friendshiptree/AppIconPlugin.java");
 const activity=read(root+"java/io/github/josephd93/friendshiptree/MainActivity.java");
 assert.equal((manifest.match(/android.intent.category.LAUNCHER/g)||[]).length,6);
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

test("shape selection filters logos without losing legacy saved icon IDs",()=>{
 assert.deepEqual(APP_ICON_SHAPES.map(s=>s.id),["standard","circle"]);
 for(const shape of APP_ICON_SHAPES){
  const variants=iconsForShape(shape.id);
  assert.deepEqual(variants.map(c=>c.logo),["hero","mind","side"]);
  for(const c of variants)assert.equal(appIconDetails(c.id).shape,shape.id);
 }
 for(const id of ["hero","mind","side"])assert.equal(appIconDetails(id).shape,"standard");
 for(const c of iconsForShape("circle")){
  const svg=read("./app-icons/"+c.id+".svg");
  assert.ok(svg.includes("A51 51")&&svg.includes("scale(.78)"));
  assert.ok(read(root+"res/drawable/ft_logo_"+c.id+"_foreground.xml").includes('android:scaleX="0.78"'));
 }
 const picker=read("./AppIconSettings.jsx");
 assert.ok(picker.indexOf("Choose your icon shape")<picker.indexOf("Choose your logo"));
 assert.ok(picker.includes("iconsForShape(shape).map"));
});
