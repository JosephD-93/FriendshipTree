import {test} from "node:test";
import assert from "node:assert/strict";
import {PRESETS,ROLES,normalizeAppearance,resolvePalette,contrastRatio,onColour} from "./appearance.js";
test("legacy remains default for existing installations",()=>{
  assert.equal(normalizeAppearance(undefined).selected,"legacy");
  assert.equal(resolvePalette(undefined,true).background,"#0F172A");
  assert.equal(resolvePalette(undefined,false).background,"#F8FAFC");
});
test("every preset has all semantic roles in both modes",()=>{
  for(const [selected,preset] of Object.entries(PRESETS)){
    for(const dark of [true,false]){
      const p=resolvePalette({selected},dark);
      assert.deepEqual(p,preset[dark?"dark":"light"]);
      for(const [key] of ROLES)assert.match(p[key],/^#[0-9a-f]{6}$/i);
      assert.ok(contrastRatio(p.text,p.background)>=4.5);
    }
  }
});
test("custom palettes retain independent light and dark colours",()=>{
  const a={selected:"custom-one",custom:[{id:"custom-one",name:"Test",dark:{background:"#112233"},light:{background:"#F0F0F0"}}]};
  assert.equal(resolvePalette(a,true).background,"#112233");
  assert.equal(resolvePalette(a,false).background,"#F0F0F0");
  assert.equal(resolvePalette(a,true).accent,PRESETS.botanical.dark.accent);
  assert.deepEqual(normalizeAppearance(JSON.parse(JSON.stringify(normalizeAppearance(a)))),normalizeAppearance(a));
});
test("invalid colours and unknown palette selections fall back safely",()=>{
  assert.equal(normalizeAppearance({selected:"__proto__",custom:[null,{}]}).selected,"legacy");
  const a={selected:"custom-x",custom:[{id:"custom-x",name:"",dark:{background:"url(evil)"}}]};
  assert.equal(resolvePalette(a,true).background,PRESETS.botanical.dark.background);
  assert.equal(normalizeAppearance(a).custom[0].name,"Custom palette");
});
test("contrast chooses legible text for light and dark blocks",()=>{
  assert.equal(onColour("#FFFFFF"),"#101820");
  assert.equal(onColour("#000000"),"#FFFFFF");
  assert.equal(contrastRatio("#000000","#FFFFFF"),21);
});

test("Google Health uses visible themed controls and the unified health dashboard",async()=>{
  const {readFileSync}=await import("node:fs");
  const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
  const ui=read("./GoogleHealthHistory.jsx"),css=read("./GoogleHealthHistory.css"),connection=read("./GoogleHealthConnection.jsx"),sleep=read("./SleepInsights.jsx"),app=read("../App.jsx"),dashboard=read("./HealthDashboard.jsx"),dashboardCss=read("./HealthDashboard.css");
  assert.match(ui,/<HealthDashboard\b/);
  assert.match(dashboard,/function StageChart\(/);
  assert.match(dashboard,/function CycleChart\(/);
  assert.match(dashboard,/function HeartChart\(/);
  assert.match(dashboard,/strokeLinecap="round"/);
  assert.match(dashboardCss,/\.ft-hd-svg\{width:100%/);
  assert.match(dashboard,/Display settings/);
  assert.match(dashboard,/Show all/);
  assert.match(dashboard,/Recommended/);
  assert.match(dashboard,/Sleep cycle trend line/);
  assert.doesNotMatch(dashboard,/type="range"/);
  assert.match(dashboard,/nightStagePath\(t,x,s=>y\(stages\.indexOf\(s\)\),NIGHT_CURVATURE\)/);
  assert.match(dashboard,/ft-hd-night-times/);
  assert.doesNotMatch(dashboard,/ring\.ticks/);
  assert.match(dashboard,/ft-hd-ring-duration/);
  assert.match(sleep,/<HealthDashboard\b[^\n]*\bexternalSettings\b[^\n]*sourceControl=/);
  assert.match(sleep,/<HealthDisplaySettings\/>\s*<\/div>/);
  assert.match(dashboard,/function StageRing\(/);
  assert.match(dashboard,/showModal\(\)/);
  assert.match(dashboard,/resting=\{show\("resting"\)\?vitals\.restingHeartRate:null\}/);
  assert.match(ui,/aria-pressed=\{period===n\}/);
  assert.doesNotMatch(ui,/<select\b/);
  assert.match(css,/\.ft-gh-panel button[^{]*\{[^}]*color|\.ft-gh-panel :is\(button,summary,input\)[^{]*\{[^}]*color:inherit/);
  assert.match(connection,/\{verified&&<GoogleHealthHistory\/>\}/);
  assert.match(sleep,/<GoogleHealthHistory day=\{day\} auto controlsOnly compact\/>/);
  assert.match(ui,/ft-gh-brand-icon/);
  assert.match(ui,/aria-expanded=\{open\}/);
  assert.match(dashboard,/ft-hd-source-row/);
  assert.match(dashboard,/Refresh Health Connect/);
  assert.match(dashboard,/ft-hd-range-switch/);
  assert.match(dashboard,/function RecoveryBreakdown\(/);
  assert.match(sleep,/<HealthDashboard\b/);
  assert.match(sleep,/aria-label="Personal baseline"/);
  assert.doesNotMatch(sleep,/<select\b/);
  const stackHealth=read("./StackHealthOverview.jsx");
  assert.match(app,/React\.createElement\(StackHealthOverview,/);
  assert.match(stackHealth,/<SleepBars\b/);
  assert.match(stackHealth,/<SleepInsights\b/);
  assert.match(stackHealth,/<StateOfMind\/>/);
  assert.match(stackHealth,/<BodyComposition\/>/);
  assert.match(stackHealth,/onClick=\{onOpenHealth\}/);
  assert.equal((app.match(/React\.createElement\(GoogleHealthConnection\)/g)||[]).length,1);
});

import {preferenceRows,validatePreferenceRows,writePreferenceRows} from "./sharedPreferences.js";
import {planCollection,decodeCollection} from "../services/recordExchangeCore.js";
function preferenceStorage(values={}){const m=new Map(Object.entries(values));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
test("shared preferences are allowlisted and preserve unrelated local settings",()=>{const s=preferenceStorage({ft_settings:JSON.stringify({theme:{darkMode:false},designAppearance:{selected:"earth"},deviceSecret:"local"}),ft_pin:"secret",ft_daily_hour_format_v1:"12",ft_task_sort_method:JSON.stringify("tap")});const rows=preferenceRows(s);assert.equal(rows.length,7);assert.equal(JSON.stringify(rows).includes("secret"),false);assert.equal(JSON.stringify(rows).includes("darkMode"),false);const target=preferenceStorage({ft_settings:JSON.stringify({theme:{darkMode:true},deviceSecret:"keep"})});writePreferenceRows(target,rows);assert.deepEqual(preferenceRows(target),rows);assert.equal(JSON.parse(target.getItem("ft_settings")).theme.darkMode,true);assert.equal(JSON.parse(target.getItem("ft_settings")).deviceSecret,"keep");assert.throws(()=>validatePreferenceRows([...rows,{id:"password",value:"x"}]));assert.throws(()=>validatePreferenceRows(rows.filter(r=>r.id!=="palette")));});
test("preference conflicts require an explicit choice; independent edits merge",()=>{const s=preferenceStorage(),base=preferenceRows(s),local=base.map(r=>r.id==="hourFormat"?{...r,value:"12"}:r.id==="routeStyle"?{...r,value:"detailed"}:r),remote=base.map(r=>r.id==="routeStyle"?{...r,value:"smoothed"}:r.id==="taskSorting"?{...r,value:"tap"}:r);const wrap=(records,parent)=>({version:1,kind:"record-collection",seedId:"seed",collection:"sharedPreferences",parent,records}),journal=decodeCollection([{id:"a",value:wrap(base,null)},{id:"b",value:wrap(remote,"a")}],"seed","sharedPreferences");const args={local,journal,baseHead:"a",collection:"sharedPreferences"};assert.equal(planCollection(args).ok,false);const p=planCollection({...args,choices:{routeStyle:"remote"}});assert.equal(p.ok,true);const v=validatePreferenceRows(p.records);assert.equal(v.routeStyle,"smoothed");assert.equal(v.hourFormat,"12");assert.equal(v.taskSorting,"tap");assert.equal(planCollection({...args,choices:{}}).ok,false);});

import {normalizePresentation,resolveDesignPalette,identityColour,identityPaint,calendarIdentityStyle,designVariables,DESIGN_SCALE} from "./appearance.js";
test("presentation is optional, bounded, and does not rewrite saved identity colours",()=>{
 const old=normalizeAppearance({selected:"botanical"});assert.equal(Object.hasOwn(old,"presentation"),false);
 assert.deepEqual(normalizePresentation({strength:120,placement:"invalid"}),{strength:100,placement:"filled"});
 const raw={...old,presentation:{strength:0,placement:"outline"}},p=resolveDesignPalette(raw,true);
 const original="#EF4444";assert.equal(identityColour(p,original).toLowerCase(),p.accent.toLowerCase());
 assert.equal(identityPaint(p,original).background,p.surface);
 assert.equal(identityColour(resolveDesignPalette({...raw,presentation:{strength:100,placement:"filled"}},true),original).toLowerCase(),original.toLowerCase());
 assert.equal(original,"#EF4444");assert.deepEqual(normalizeAppearance(raw),raw);
});
test("every category placement selects readable event text, with protected semantic activities unchanged",()=>{
 for(const selected of Object.keys(PRESETS))for(const dark of [true,false])for(const placement of ["outline","tinted","filled"]){
 const p=resolveDesignPalette({selected,presentation:{strength:80,placement}},dark);
 const paint=identityPaint(p,"#9333EA");assert.ok(contrastRatio(paint.text,paint.background)>=4.5);
 const style=calendarIdentityStyle(p,{title:"Ordinary event"},"#9333EA");assert.equal(style.background,paint.background);
 assert.deepEqual(calendarIdentityStyle(p,{activityKind:"unavailable"},"#000000"),{});
 assert.deepEqual(calendarIdentityStyle(p,{schoolDay:true},"#9333EA"),{});
 }
 assert.deepEqual(calendarIdentityStyle(resolveDesignPalette(undefined,true),{title:"Legacy"},"#9333EA"),{});
});
test("geometry tokens are shared and new appearance preferences round-trip through linked palette data",()=>{
 const p=resolveDesignPalette({selected:"botanical"},true);const vars=designVariables(p);
 assert.equal(vars["--ft-ui-bg"],p.background);assert.equal(vars["--ft-ui-touch"],DESIGN_SCALE.touch+"px");
 const storage=preferenceStorage(),appearance={selected:"botanical",presentation:{strength:80,placement:"filled"}};
 const rows=preferenceRows(storage,{appearance});assert.deepEqual(validatePreferenceRows(rows).palette.presentation,appearance.presentation);
 writePreferenceRows(storage,rows);assert.deepEqual(preferenceRows(storage),rows);
});

test("primary controls use the shared icon vocabulary and accessible labels",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const icon=read("./DesignIcon.jsx"),app=read("../App.jsx"),branch=read("./AddBranchMenu.jsx");
 assert.match(icon,/strokeWidth=\{1\.8\}/);assert.match(icon,/aria-hidden="true"/);
 assert.match(app,/DesignIcon,\{name:icon\}/);assert.match(app,/DesignIcon,\{name:tab.id/);
 assert.match(branch,/ItemIcon size=\{16\} color=\{c\}/);assert.match(branch,/aria-label="Add options"/);assert.match(app,/aria-label":fabOpen\?"Close map tools"/);
 assert.match(app,/photoBorderMode==="group"\?identityColour\(designPalette,getPhotoBorderColor\(node\)\):getPhotoBorderColor\(node\)/);
});

test("studio uses live palette and isolated example data with shared control geometry",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const studio=read("./StudioPreview.jsx"),settings=read("./AppearanceSettings.jsx"),controls=read("./DesignControls.jsx");
 assert.match(studio,/function MapSample/);assert.doesNotMatch(studio,/STUDIO_PHONE|STUDIO_TABLET|setDevice\(/);
 assert.match(studio,/identityPaint\(p,c\)/);
 assert.match(studio,/setView\(id\)/);
 assert.match(settings,/<StudioPreview palette=\{demoPalette\}/);
 assert.doesNotMatch(studio,/localStorage|indexedDB|fetch\(/);
 assert.match(controls,/minHeight:s\.touch,minWidth:s\.touch/);
 assert.match(read("./CalendarAddMenu.jsx"),/<DesignDialogHeader/);
 assert.match(read("./SectionActivities.jsx"),/<DesignCard/);
});

import {DISPLAY_KEY,DISPLAY_DEFAULTS,normalizeDisplay,readDisplay,resolveDisplayScale} from "./appearance.js";
test("device display settings are bounded and retain minimum touch targets",()=>{
 assert.deepEqual(normalizeDisplay(null),DISPLAY_DEFAULTS);
 assert.deepEqual(normalizeDisplay({density:"invalid",text:999,rounding:-9}),{density:"balanced",text:125,rounding:0});
 const compact=resolveDisplayScale({density:"compact",text:125,rounding:0});
 const spacious=resolveDisplayScale({density:"spacious",text:90,rounding:20});
 assert.ok(compact.space<spacious.space);
 assert.ok(compact.body>spacious.body);
 assert.equal(compact.touch,48);assert.equal(spacious.touch,60);
 assert.equal(compact.radiusCard,0);assert.equal(spacious.radiusCard,28);
 assert.equal(designVariables(resolveDesignPalette(undefined,true,{density:"spacious",text:125,rounding:8}))["--ft-ui-radius"],"8px");
});
test("display preferences stay device-local during shared palette sync",()=>{
 const s=preferenceStorage({[DISPLAY_KEY]:JSON.stringify({density:"compact",text:110,rounding:8})});
 const target=preferenceStorage({[DISPLAY_KEY]:JSON.stringify({density:"spacious",text:100,rounding:14})});
 const prior=readDisplay(target),rows=preferenceRows(s);
 assert.equal(JSON.stringify(rows).includes("density"),false);
 writePreferenceRows(target,rows);
 assert.deepEqual(readDisplay(target),prior);
 assert.equal(readDisplay(s).density,"compact");
 assert.deepEqual(readDisplay(preferenceStorage({[DISPLAY_KEY]:"bad"})),DISPLAY_DEFAULTS);
});

test("migrated panels share neutral surface tokens while keeping priority and health semantics",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 assert.match(read("./TaskOrganiser.jsx"),/<DesignDialogHeader palette=\{palette\}/);
 assert.match(read("./TaskOrganiser.jsx"),/designVariables\(palette\)/);
 assert.match(read("./TaskOrganiser.css"),/\.ft-daily-task-panel \.ft-task-row\{background:var\(--task-surface\)\}/);
 assert.match(read("./ProfileRedesign.jsx"),/\.\.\.p.designTokens/);
 assert.match(read("./HealthDashboard.jsx"),/getPropertyValue\("--ft-ui-surface"\)/);
 assert.match(read("./HealthDashboard.css"),/--ft-ui-card-radius/);
 assert.match(read("./BodyComposition.css"),/--ft-ui-surface/);
});

test("legacy menu and event editor surfaces follow shared appearance",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");const app=read("../App.jsx");
 for(const [start,end] of [["searchOpen&&(()=>","partnerFlowerEditor&&"],["showBirthdayPicker&&selectedNode","showHabitEditor&&"],["lassoMenuOpen&&lassoSelected.length","lassoMode&&React.createElement"],["clearLeavesConfirm&&","rakeActive&&viewMode"],["driveBackupSelector&&(()=>","bottomAddDrag&&"]]){
 const a=app.indexOf(start),b=app.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);assert.match(app.slice(a,b),/designPalette\.(surface|background)/);assert.match(app.slice(a,b),/uiScale\.radiusPanel/);
 }
 assert.match(read("./EventEditor.jsx"),/designVariables\(p\)/);assert.match(read("./EventEditor.css"),/--ft-ui-panel-radius/);
});


test("studio controls and profile secondary content follow local display settings",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const settings=read("./AppearanceSettings.jsx"),studio=read("./StudioPreview.jsx"),profile=read("./ProfileRedesign.css");
 assert.match(settings,/\.\.\.designVariables\(p\),background:p.background/);
 assert.match(settings,/fontSize:S.body,minWidth:0/);
 assert.match(settings,/borderRadius:S.radiusCard/);
 assert.match(settings,/flexWrap:"wrap"/);
 assert.match(studio,/previewViews\.map/);
 assert.match(studio,/view==="tasks"\?<TaskSample/);
 assert.match(studio,/TASK_CATEGORIES\.find/);
 assert.match(studio,/taskCard\("Now","now"/);
 assert.match(profile,/\.ft-profile-info-row\{font-size:var\(--ft-ui-body,14px\);padding:var\(--ft-ui-space,8px\)/);
 assert.match(profile,/\.ft-profile-thumb\{border-radius:var\(--ft-ui-radius,10px\)/);
 assert.match(profile,/\.ft-profile-section-heading\{font-size:var\(--ft-ui-body,14px\);min-height:var\(--ft-ui-touch,44px\)/);
});

import {applyDesignVariables} from "./appearance.js";
test("document appearance bridge applies and restores root variables for portals",()=>{
 const values=new Map([["--ft-ui-bg",["#123456","important"]]]),style={getPropertyValue:key=>values.get(key)?.[0]||"",getPropertyPriority:key=>values.get(key)?.[1]||"",setProperty:(key,value,priority="")=>values.set(key,[value,priority]),removeProperty:key=>values.delete(key)};
 const palette=resolveDesignPalette({selected:"pastel"},false,{density:"spacious",text:125,rounding:20});
 const reset=applyDesignVariables(style,palette);
 assert.equal(style.getPropertyValue("--ft-ui-bg"),palette.background);assert.equal(style.getPropertyValue("--ft-ui-panel-radius"),"40px");assert.equal(style.getPropertyValue("--ft-ui-icon-small"),"16px");
 reset();assert.deepEqual([...values],[["--ft-ui-bg",["#123456","important"]]]);
});
test("tablet preview and portal surfaces share appearance without touching private records",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 assert.match(read("../App.jsx"),/applyDesignVariables\(document.documentElement.style,resolveDesignPalette\(/);
 assert.match(read("./StudioPreview.jsx"),/className="ft-studio-example-content"/);
 for(const path of ["./LocationManager.css","./StateOfMind.css","./PrivateActivities.css","./PrivateGallery.css"])assert.match(read(path),/var\(--ft-ui-panel-radius,20px\)/);
 assert.match(read("./CalendarNavigation.css"),/\.ft-cal-notebook \.ft-cal-tabs button\{font-size:var\(--ft-ui-caption,12px\)/);
});

test("appearance studio is a full-screen responsive workspace with independent demo and settings panes",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const ui=read("./AppearanceSettings.jsx"),css=read("./AppearanceStudio.css"),preview=read("./StudioPreview.jsx");
 assert.match(ui,/showModal\(\)/);assert.match(ui,/createPortal\(<dialog/);
 assert.ok(ui.indexOf('className="ft-studio-demos"')<ui.indexOf('className="ft-studio-settings"'));
 assert.match(ui,/data-phone-pane=\{phonePane\}/);
 assert.match(css,/@media \(min-width:600px\), \(orientation:landscape\) and \(min-width:560px\)/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/\.ft-studio-demos,\.ft-studio-settings\{[^}]*overflow-y:auto/);
 assert.match(css,/\.ft-studio-workspace\[data-phone-pane\]>.ft-studio-demos,\.ft-studio-workspace\[data-phone-pane\]>.ft-studio-settings\{display:block\}/);
 assert.match(preview,/className="ft-studio-preview-svg"/);
 assert.equal((ui.match(/<StudioPreview palette=\{demoPalette\}/g)||[]).length,1);
});

test("studio uses section samples with no device selector or Add demo and the actual balance wheel",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const studio=read("./StudioPreview.jsx"),settings=read("./AppearanceSettings.jsx"),css=read("./AppearanceStudio.css"),app=read("../App.jsx");
 assert.doesNotMatch(studio,/Preview device|\["add","Add"\]|STUDIO_PHONE|STUDIO_TABLET/);
 assert.match(studio,/<BalanceWheel positions=/);assert.match(studio,/function HealthSample/);
 assert.match(settings,/root.style.backgroundColor=p.frame/);assert.match(css,/\.ft-studio-close\{/);
 const a=app.indexOf('activeTab==="health"&&(()=>{const success='),b=app.indexOf('["creativity","knowledge","health","growth"].includes(activeTab)',a);
 assert.ok(a>=0&&b>a);const health=app.slice(a,b);assert.match(health,/background:palette.surface/);assert.match(health,/color:palette.muted/);assert.doesNotMatch(health,/#1e293b|#f8fafc/);
});

import {normalizeHex,hexToHsv,hsvToHex,gridColours,hexagonColours,cyclePicker,normalizeSavedColours,MAX_SAVED_COLOURS,MAX_CUSTOM_PALETTES} from "./colourPickerModel.js";
import {categoryBaseColour,categoryColour,categoryView} from "./appearance.js";
test("colour picker accepts HEX and keeps the three representations consistent",()=>{
 assert.equal(normalizeHex("a3f"),"#AA33FF");assert.equal(normalizeHex("#abcDEF"),"#ABCDEF");assert.equal(normalizeHex("bad!"),null);
 for(const c of ["#000000","#FFFFFF","#FF0000","#123456","#ABCDEF","#82AC67"]){const {h,s,v}=hexToHsv(c);assert.equal(hsvToHex(h,s,v),c)}
 assert.equal(gridColours().flat().length,70);assert.deepEqual(hexagonColours().map(r=>r.length),[5,6,7,8,9,8,7,6,5]);
 assert.equal(cyclePicker("grid",-1),"gradient");assert.equal(cyclePicker("gradient",1),"grid");
});
test("saved colour collections and category overrides round trip without changing stored life scores",()=>{
 const saved=Array.from({length:MAX_SAVED_COLOURS+10},(_,i)=>"#"+i.toString(16).padStart(6,"0"));
 assert.equal(normalizeSavedColours([...saved,"#xyz"]).length,MAX_SAVED_COLOURS);
 const appearance=normalizeAppearance({selected:"earth",categoryColours:{health:"#abc",social:"#121212",unknown:"#fff"},savedColours:["#ABC","#aabbcc","#FF0000"]});
 assert.deepEqual(appearance.categoryColours,{health:"#AABBCC",social:"#121212"});assert.deepEqual(appearance.savedColours,["#AABBCC","#FF0000"]);
 const p=resolveDesignPalette(appearance,true),dim={health:.7,color:"#EF4444",weeklyScore:12};
 assert.equal(categoryBaseColour(p,"health",dim.color),"#AABBCC");assert.equal(categoryView(p,"health",dim).color,"#AABBCC");assert.equal(dim.color,"#EF4444");assert.equal(dim.health,.7);
 assert.equal(categoryColour(resolveDesignPalette({...appearance,presentation:{strength:0,placement:"outline"}},true),"health").toLowerCase(),p.accent.toLowerCase());
 const rows=preferenceRows(preferenceStorage(),{appearance});assert.deepEqual(validatePreferenceRows(rows).palette,appearance);
 const many=Array.from({length:MAX_CUSTOM_PALETTES},(_,i)=>({id:"custom-"+i,name:"Palette "+i}));assert.equal(normalizeAppearance({custom:many}).custom.length,MAX_CUSTOM_PALETTES);
});
test("shared picker is mounted for category and palette editing with arrows, swipe and gradient controls",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const ui=read("./AppearanceSettings.jsx"),picker=read("./ColourPicker.jsx"),app=read("../App.jsx");
 assert.match(ui,/pickerUI\("category"\)/);assert.match(ui,/pickerUI\("role"\)/);assert.doesNotMatch(ui,/type="color"/);
 assert.match(picker,/onTouchEnd:touchEnd/);assert.match(picker,/Previous colour picker/);assert.match(picker,/aria-label="HEX colour"/);assert.match(picker,/aria-label="Hue"/);
 assert.match(app,/categoryColour\(palette,t.id/);assert.match(read("./LiveBalanceWheel.jsx"),/categoryColour\(palette,key/);
});

import {hexagonLayout} from "./colourPickerModel.js";
test("honeycomb cells have equal edges, shared vertices and fit the viewbox",()=>{
 const size=16,{width,height,cells}=hexagonLayout(size);
 assert.equal(cells.length,61);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const adjacent=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
 let shared=0;
 for(const cell of cells){
  for(let i=0;i<6;i++){
   const v=cell.vertices[i];assert.ok(v[0]>=0&&v[0]<=width&&v[1]>=0&&v[1]<=height);
   assert.ok(Math.abs(distance(v,cell.vertices[(i+1)%6])-size)<1e-9);
  }
  for(const [dq,dr] of adjacent){
   const n=cells.find(c=>c.q===cell.q+dq&&c.r===cell.r+dr);if(!n)continue;
   assert.equal(cell.vertices.filter(v=>n.vertices.some(w=>distance(v,w)<1e-9)).length,2);
   shared++;
  }
 }
 assert.equal(shared/2,156);
});

import {COLOUR_FAMILIES,familyHsv,familyCoordinates,familyRange,familyColour,inFamily,normalizeFamily,PICKER_PREF_KEY,readPickerPreferences,writePickerPreferences} from "./colourPickerModel.js";
test("all nine families recolour both swatch layouts without modifying honeycomb coordinates",()=>{
 const base=hexagonLayout();
 for(const id of Object.keys(COLOUR_FAMILIES)){
  const grid=gridColours(id),wheel=hexagonLayout(16,id),r=familyRange(id);
  assert.equal(grid.flat().length,70);assert.equal(wheel.cells.length,61);
  assert.deepEqual(wheel.cells.map(c=>c.vertices),base.cells.map(c=>c.vertices));
  for(const c of [...grid.flat(),...wheel.cells.map(c=>c.color)]){assert.match(c,/^#[0-9A-F]{6}$/);const v=hexToHsv(c).v;assert.ok(v>=r.v[0]-.005&&v<=r.v[1]+.005)}
  const hsv=familyHsv(id,120,.35,.75),pos=familyCoordinates(id,hsv);
  assert.ok(Math.abs(pos.s-.35)<1e-9&&Math.abs(pos.v-.75)<1e-9);assert.ok(inFamily(id,hsv));
 }
 assert.equal(normalizeFamily("__proto__"),"full");
 assert.equal(familyColour("full","#123456"),"#123456");
 assert.notEqual(familyColour("pastel","#FF0000"),familyColour("neon","#FF0000"));
});
test("category family is reversible and synced, picker choices stay device-local",()=>{
 const raw=normalizeAppearance({categoryColours:{health:"#FF0000"},savedColours:["#123456"],categoryFamily:"pastel"}),p=resolveDesignPalette(raw,true);
 assert.equal(categoryBaseColour(p,"health"),"#FF0000");assert.equal(categoryColour(p,"overall","#d4a017"),"#d4a017");
 assert.notEqual(categoryColour(p,"health"),"#FF0000");
 assert.equal(categoryColour(resolveDesignPalette({...raw,categoryFamily:"full"},true),"health"),"#FF0000");
 const storage=preferenceStorage();writePickerPreferences(storage,{mode:"gradient",family:"neon"});
 assert.deepEqual(readPickerPreferences(storage),{mode:"gradient",family:"neon"});
 assert.deepEqual(readPickerPreferences(preferenceStorage()),{mode:"hexagon",family:"full"});
 const rows=preferenceRows(storage,{appearance:raw});assert.deepEqual(validatePreferenceRows(rows).palette,raw);assert.equal(JSON.stringify(rows).includes("gradient"),false);
 assert.equal(Object.hasOwn(normalizeAppearance({categoryFamily:"invalid"}),"categoryFamily"),false);
});
test("picker family controls are separate from selection and saved HEX values",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
 const picker=read("./ColourPicker.jsx"),ui=read("./AppearanceSettings.jsx");
 assert.match(picker,/gridColours\(family\)/);assert.match(picker,/hexagonLayout\(16,family\)/);
 assert.match(picker,/aria-label="Picker colour family"/);assert.match(picker,/familyHsv\(family,hsv.h,x,y\)/);
 assert.match(ui,/aria-label="Category colour family"/);
 assert.match(picker,/onClick=\{\(\)=>onSave\(current\)\}/);
});

test("settings groups separate presentation, map, planner, permissions, data and destructive actions",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8"),app=read("../App.jsx"),controls=read("./SettingsControls.jsx"),css=read("./SettingsControls.css");
 const start=app.indexOf('settingsOpen&&React.createElement("div",{className:"ft-settings-overlay"'),end=app.indexOf("showAddMenu&&!isFriendProfile",start),settings=app.slice(start,end);
 assert.ok(start>=0&&end>start);
 for(const section of ["appearance","map","profiles","toolbar","filters","tasks","notifications","data","assistant","reset"])assert.ok(settings.includes('React.createElement(SH,{k:"'+section+'"})'));
 assert.ok(settings.indexOf('settingsSections.tasks&&')<settings.indexOf('React.createElement(TaskSettings,'));
 assert.ok(settings.indexOf('settingsSections.reset&&')<settings.indexOf('title:"Danger zone"'));
 assert.match(settings,/React.createElement\(SettingsRange,\{label:"Additional text scale"/);
 assert.match(controls,/role="switch"/);assert.match(css,/var\(--ft-ui-accent\)/);
 assert.match(read("./DataCentre.jsx"),/var\(--ft-ui-card-radius,14px\)/);
 assert.match(read("./SyncSettingsLayout.jsx"),/var\(--ft-ui-grid,#64748b\)/);
});

import {groupColour} from "./appearance.js";
test("group colours follow family and individuality without changing saved identities",()=>{
 const raw="#EF4444",base=resolveDesignPalette({categoryFamily:"full"},true),pastel=resolveDesignPalette({categoryFamily:"pastel"},true);
 assert.equal(groupColour(base,raw),raw);
 assert.notEqual(groupColour(pastel,raw),raw);
 assert.equal(groupColour(resolveDesignPalette({categoryFamily:"pastel",presentation:{strength:0,placement:"outline"}},true),raw).toLowerCase(),pastel.accent.toLowerCase());
 assert.equal(raw,"#EF4444");
});
test("overview icons share one grid and Drive shortcut anchors to Add without permanent save dot",async()=>{
 const {readFileSync}=await import("node:fs");const read=name=>readFileSync(new URL(name,import.meta.url),"utf8"),app=read("../App.jsx"),css=read("../index.css"),sync=read("./ForegroundSyncSettings.jsx");
 assert.match(app,/className:"ft-overview-category-grid"/);
 assert.match(css,/grid-template-columns:repeat\(10,minmax\(0,1fr\)\)/);
 assert.match(app,/TABS.find\(t=>t.id===activeTab\)\?\.label/);
 assert.match(app,/saveStatus==="error"&&React.createElement\("div",\{className:"ft-local-save-warning"/);
 assert.doesNotMatch(app,/title:saveStatus==="saved"\?"Saved"/);
 assert.match(sync,/data-ft-add-tab/);assert.match(sync,/n.top-size-gap/);
 assert.match(app,/hubColor\[h.id\]=displayHubColour\(h.id\)/);assert.ok(app.indexOf("const designPalette=resolveDesignPalette")<app.indexOf("color:displayHubColour(child.id)"));
 assert.match(app,/background:hubColor\[h.id\]/);
});

import {mapIdentityPaint} from "./appearance.js";
test("map identity shares the activity fill modes without losing text contrast",()=>{
 for(const selected of Object.keys(PRESETS))for(const dark of [true,false])for(const placement of ["outline","tinted","filled"]){
  const p=resolveDesignPalette({selected,presentation:{strength:100,placement}},dark);
  for(const color of ["#121212","#FFFF00","#E5A2B0","#275590",p.background]){
   const paint=mapIdentityPaint(p,color);
   assert.equal(paint.color,color);
   assert.equal(paint.fillOpacity,placement==="outline"?0:placement==="tinted"?.22:1);
   assert.equal(paint.fill,placement==="outline"?"none":color);
   assert.ok(contrastRatio(paint.text,paint.background)>=4.5,JSON.stringify({selected,dark,placement,color,paint}));
   if(placement==="outline")assert.equal(paint.background,p.background);
   if(placement==="filled")assert.equal(paint.background,color);
  }
 }
 const p=resolveDesignPalette(undefined,true);
 assert.equal(mapIdentityPaint(p,"#FF0000",{category:true}).fillOpacity,0);
});

test("category rails remain subtle with readable coloured labels in every placement",()=>{
 for(const selected of Object.keys(PRESETS))for(const dark of [true,false])for(const placement of ["outline","tinted","filled"]){
  const p=resolveDesignPalette({selected,presentation:{strength:100,placement}},dark);
  for(const color of ["#121212","#FFFF00","#E5A2B0","#275590",p.background]){
   const paint=mapIdentityPaint(p,color,{category:true});
   assert.equal(paint.color,color);
   assert.equal(paint.fillOpacity,placement==="outline"?0:placement==="tinted"?.10:.22);
   assert.ok(contrastRatio(paint.text,paint.background)>=4.5);
   if(placement==="outline")assert.equal(paint.background,p.background);
  }
 }
});

import {habitCardPaint} from "./appearance.js";
import {remapHabitPixels} from "./habitIconColours.js";
test("habit cards follow category paint independently of original, themed and monochrome icons",()=>{
 for(const selected of Object.keys(PRESETS))for(const dark of [true,false])for(const placement of ["outline","tinted","filled"]){
  const raw={selected,presentation:{strength:100,placement},categoryColours:{health:"#DDA0B0"}};
  const p=resolveDesignPalette(raw,dark),color=categoryColour(p,"health"),paint=habitCardPaint(p,color);
  assert.equal(paint.color.toLowerCase(),color.toLowerCase());
  assert.ok(contrastRatio(paint.text,paint.background)>=4.5);
  assert.ok(contrastRatio(paint.muted,paint.background)>=4.5);
  assert.equal(paint.progressBackground(0).toLowerCase(),paint.background.toLowerCase());
  assert.notEqual(paint.progressBackground(1),paint.progressBackground(0));
  const original=new Uint8ClampedArray([255,0,0,255,0,255,0,255,0,0,255,255]);
  assert.deepEqual(remapHabitPixels(original.slice(),"original",p),original);
  for(const habitIconMode of ["theme","monochrome"]){
   const next=resolveDesignPalette({...raw,habitIconMode},dark);
   assert.equal(normalizeAppearance({...raw,habitIconMode}).habitIconMode,habitIconMode);
   assert.equal(habitCardPaint(next,color).background,paint.background);
   const mapped=remapHabitPixels(original.slice(),habitIconMode,next);
   assert.notDeepEqual(mapped,original);
   for(let i=0;i<mapped.length;i+=4){assert.equal(mapped[i+3],255);if(habitIconMode==="monochrome"){assert.equal(mapped[i],mapped[i+1]);assert.equal(mapped[i+1],mapped[i+2]);}}
   if(habitIconMode==="theme")assert.equal(new Set([0,4,8].map(i=>Array.from(mapped.slice(i,i+3)).join(","))).size,3);
  }
 }
 assert.equal(Object.hasOwn(normalizeAppearance({habitIconMode:"original"}),"habitIconMode"),false);
 assert.equal(Object.hasOwn(normalizeAppearance({habitIconMode:"invalid"}),"habitIconMode"),false);
});

test("habit icon remapping retains multiple palette hues, alpha and monochrome detail",()=>{
 const p=resolveDesignPalette({selected:"earth",habitIconMode:"theme"},true);
 const source=new Uint8ClampedArray([200,0,0,255,230,0,0,255,0,220,0,255,0,0,220,255,220,220,220,255,70,70,70,255,120,120,120,255,0,0,0,0]);
 const theme=remapHabitPixels(source.slice(),"theme",p);
 assert.notDeepEqual(theme.slice(0,3),theme.slice(4,7));
 assert.notDeepEqual(theme.slice(4,7),theme.slice(8,11));
 assert.notDeepEqual(theme.slice(8,11),theme.slice(12,15));
 assert.deepEqual(theme.slice(28),source.slice(28));
 for(let i=3;i<source.length;i+=4)assert.equal(theme[i],source[i]);
 const gray=remapHabitPixels(source.slice(),"monochrome",p);
 assert.ok(gray[16]-gray[20]>150);
 assert.ok(gray[24]>gray[20]&&gray[24]<gray[16]);
 const other=remapHabitPixels(source.slice(),"theme",resolveDesignPalette({selected:"nordic"},true));
 assert.notDeepEqual(theme,other);
});

import {healthStatusColours} from "./appearance.js";
test("health status hues stay independent of theme and choose contrasting light/dark variants",()=>{assert.deepEqual(healthStatusColours("#ffffff"),{good:"#16703a",caution:"#87520b",bad:"#b42332"});assert.deepEqual(healthStatusColours("#40382a"),{good:"#68d495",caution:"#f5c368",bad:"#ff8585"});assert.deepEqual(healthStatusColours("#111827"),{good:"#68d495",caution:"#f5c368",bad:"#ff8585"});});

test("device shape presets keep touch sizes and use shared display tokens",()=>{const flat=resolveDisplayScale({rounding:0}),round=resolveDisplayScale({rounding:10}),pill=resolveDisplayScale({rounding:20,shape:"pill"});assert.equal(flat.radiusButton,0);assert.equal(round.radiusButton,10);assert.equal(pill.radiusButton,999);assert.equal(pill.radiusCard,28);assert.equal(pill.touch,48);assert.equal(readDisplay(preferenceStorage({[DISPLAY_KEY]:JSON.stringify({shape:"pill",rounding:20})})).shape,"pill");});
