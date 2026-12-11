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
  assert.match(app,/Health records · body composition, mood and imports/);
  assert.equal((app.match(/React\.createElement\(GoogleHealthConnection\)/g)||[]).length,1);
});
