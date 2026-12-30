import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
const source=readFileSync(new URL("../App.jsx",import.meta.url),"utf8");
const ast=parse(source,{sourceType:"module",plugins:["jsx"]});
const found={};
const parent=new Map();
const prop=(node,key)=>node?.type==="ObjectExpression"?node.properties.find(p=>p.type==="ObjectProperty"&&(p.key.name===key||p.key.value===key))?.value:null;
const create=node=>node?.type==="CallExpression"&&node.callee?.type==="MemberExpression"&&node.callee.object.name==="React"&&node.callee.property.name==="createElement";
function visit(node,up){
 if(!node||typeof node!=="object"||typeof node.type!=="string")return;
 if(up)parent.set(node,up);
 if(create(node)){
   if(node.arguments[0]?.name==="CalendarPlannerV2")found.calendar=node;
   if(prop(node.arguments[1],"className")?.value==="ft-bottom-tabs")found.navigation=node;
   if(node.arguments[0]?.value==="svg"&&prop(node.arguments[1],"ref")?.name==="svgRef")found.map=node;
 }
 if(node.type==="LogicalExpression"&&node.operator==="&&"&&node.left.type==="BinaryExpression"&&node.left.operator==="==="&&node.left.left.name==="viewMode"&&node.left.right.value==="me"&&node.right.type==="CallExpression"&&node.right.callee.type==="ArrowFunctionExpression")found.overview=node;
 for(const value of Object.values(node)){
   if(Array.isArray(value))for(const item of value)visit(item,node);
   else visit(value,node);
 }
}
visit(ast,null);
test("Calendar mounts beside navigation, not inside the Map wrapper",()=>{
 assert.ok(found.calendar&&found.navigation&&found.map&&found.overview);
 const guard=parent.get(found.calendar);
 assert.equal(guard.left.left.name,"viewMode");
 assert.equal(guard.left.right.value,"calendar");
 assert.equal(parent.get(guard),parent.get(found.navigation));
 const mapGuard=parent.get(found.map);
 assert.equal(mapGuard.left.operator,"!==");
 assert.equal(mapGuard.left.right.value,"calendar");
 const wrapper=parent.get(mapGuard);
 for(const node of [found.calendar,found.overview]){
   for(let ancestor=parent.get(node);ancestor;ancestor=parent.get(ancestor))assert.notEqual(ancestor,wrapper,"Independent page must not be a child of the map wrapper");
 }
});

// Sync, planner and destructive controls each belong to their own collapsed section.
test("sync settings, reset controls and task settings stay inside their dedicated sections",()=>{
 const panels=[];let reset=null,taskSettings=null;
 function walk(node){
  if(!node||typeof node!=="object"||typeof node.type!=="string")return;
  if(create(node)&&node.arguments[0]?.name==="SyncSettingsGroup")panels.push(node);
  if(create(node)&&node.arguments[0]?.name==="TaskSettings")taskSettings=node;
  if(node.type==="StringLiteral"&&node.value.includes("True Factory Reset?"))reset=node;
  for(const value of Object.values(node)){if(Array.isArray(value))for(const item of value)walk(item);else walk(value);}
 }
 walk(ast);
 function guard(node,key){for(let up=node;up;up=parent.get(up)){if(up.type==="LogicalExpression"&&up.operator==="&&"&&up.left.type==="MemberExpression"&&up.left.object.name==="settingsSections"&&up.left.property.name===key)return up;}return null;}
 // The unified Data Centre now uses one enclosing SyncSettingsGroup.
 assert.equal(panels.length,1);assert.ok(reset&&taskSettings);const data=guard(panels[0],"data");assert.ok(data);for(const panel of panels)assert.equal(guard(panel,"data"),data);assert.ok(guard(reset,"reset"));assert.equal(guard(reset,"data"),null);assert.ok(guard(taskSettings,"tasks"));assert.equal(guard(taskSettings,"data"),null);assert.match(source,/setConfirmModal\(\{title:"True Factory Reset\?",message:[^}]+danger:true,onConfirm:run\}\)/);
});

test("storage-writing effects do not return a boolean as a React cleanup",()=>{assert.doesNotMatch(source,/(?:React\.)?useEffect\(\(\)=>save(?:Data|Raw)\(/);});

const addMenuSource=readFileSync(new URL("./CalendarAddMenu.jsx",import.meta.url),"utf8");
const dailyGridSource=readFileSync(new URL("./DailyActivityGrid.jsx",import.meta.url),"utf8");
test("calendar task and event shortcuts share the activity composer and retain existing save paths",()=>{
 const editor=readFileSync(new URL("./EventEditor.jsx",import.meta.url),"utf8");
 assert.match(addMenuSource,/if\(id==="event"\|\|id==="task"\)\{if\(date\)\{onEvent\(date\);onClose\(\)\}\}/);


 assert.match(source,/onEvent:\(date,startTime="",endTime=""\)=>setDraft\(\{date,title:"",notes:"",location:"",peopleIds:\[\],color:DEFAULT_EVENT_COLOR,startTime,endTime\}\)/);
 assert.match(source,/draft&&React\.createElement\(EventEditor,\{draft,setDraft,[^\n]+onTask:details=>setTasks/);
 assert.match(editor,/kind==="task"\)\{await onTask\(activityTaskDetails\(draft,endpoint\)\);\}/);
 assert.match(editor,/kind==="routine"\)\{[\s\S]*?saveRoutines\(localStorage,\[\.\.\.all,activityRoutine/);
 assert.match(editor,/else await onEvent\(/);
 assert.match(editor,/type="submit" disabled=\{saving\}/);
 assert.match(editor,/aria-label="Close activity editor" disabled=\{saving\} onClick=\{onClose\}/);
 assert.equal((addMenuSource.match(/createPortal\(/g)||[]).length,1);
 assert.equal((editor.match(/createPortal\(/g)||[]).length,1);
 parse(editor,{sourceType:"module",plugins:["jsx"]});
});
test("shopping batch and daily sleep refresh are wired",()=>{assert.match(source,/onShopping:\(date,texts\)=>\{const items=texts\.map/);assert.match(addMenuSource,/onShopping\(date,shoppingTexts\)/);assert.match(source,/healthData,healthLoading,onRefreshHealth,gestures:gestureMap/);assert.match(dailyGridSource,/await onRefreshHealth\(\)/);});
test("daily hour preferences persist independently and both daily grids receive them",()=>{assert.match(source,/localStorage\.setItem\("ft_daily_hour_format_v1",value\)/);assert.match(source,/localStorage\.setItem\("ft_daily_hour_position_v1",value\)/);assert.match(source,/HourLabelSettings,\{value:hourFormat,onChange:changeHourFormat,position:hourPosition,onPosition:changeHourPosition,palette\}/);assert.match(source,/gestures:gestureMap,hourFormat,hourPosition,onOpenHealth,onCreate:/);assert.match(dailyGridSource,/hourLabelMinute\(m,hourPosition\)/);});
test("sleep is a timed card with a single arrow control, inline progress and refresh inside the details dialog",()=>{assert.match(dailyGridSource,/blocks\.filter\(b=>b\.kind!=="sleep"\)\.map/);assert.match(dailyGridSource,/\.\.\.workouts,sleepCard\],\{condensed,hasSleep,cut\}\)/);assert.match(dailyGridSource,/const cards=visibleDailyCards\(/);assert.match(dailyGridSource,/onClick=\{\(\)=>setExpanded\(v=>!v\)\}/);assert.match(dailyGridSource,/onClick=\{openSleep\}/);assert.match(dailyGridSource,/hasSleep\?setShowSleepDetails\(true\):requestSleep\(\)/);assert.doesNotMatch(dailyGridSource,/className="ft-daily-sleep-refresh"/);assert.match(dailyGridSource,/aria-label="Sleep details"[\s\S]*?<header[^>]*>[\s\S]*?aria-label="Refresh sleep data"[^>]*onClick=\{requestSleep\}/);assert.equal((dailyGridSource.match(/aria-label="Refresh sleep data"/g)||[]).length,1);assert.match(dailyGridSource,/SleepBars main=\{mainSleep\}/);assert.match(dailyGridSource,/className="ft-daily-sleep-shimmer" role="status"/);assert.equal((dailyGridSource.match(/Syncing health data/g)||[]).length,1);const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");assert.match(css,/translateY\(-50%\)/);assert.match(css,/prefers-reduced-motion/);});

test("advanced Wellbeing shortcut is off by default and controlled from settings; daily labels are bold",()=>{const root=readFileSync(new URL("../main.jsx",import.meta.url),"utf8");assert.match(root,/localStorage\.getItem\("ft_wellbeing_shortcut_v1"\)==="true"/);assert.match(root,/showWellbeingShortcut&&!plannerOpen&&<button/);assert.match(source,/Show advanced Wellbeing shortcut/);assert.match(source,/settingsSections\.notifications&&React\.createElement\("section"[\s\S]*?React\.createElement\(SettingsToggle,\{label:"Show advanced Wellbeing shortcut",checked:showWellbeingShortcut,onChange:onWellbeingShortcutChange\}\)/);const controls=readFileSync(new URL("./SettingsControls.jsx",import.meta.url),"utf8");assert.match(controls,/checked=\{!!checked\}[\s\S]*?onChange=\{e=>onChange\(e.target.checked\)\}/);const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");assert.match(css,/\.ft-daily-hour-label\{[^}]*font-size:16px;font-weight:700/);assert.match(css,/\.ft-daily-early-button\{[^}]*font-size:16px;font-weight:700/);assert.doesNotMatch(addMenuSource,/TaskEditorBoundary/);});

// Portals bubble through React ancestors even when their DOM is outside Settings.
test("Settings dismisses only on its own backdrop and location portals isolate taps",()=>{assert.match(source,/settingsOpen&&React\.createElement\("div",\{className:"ft-settings-overlay",onPointerDown:e=>\{if\(e\.target===e\.currentTarget&&Date\.now\(\)-settingsOpenTime\.current>400\)/);for(const path of ["./LocationManager.jsx","./AdventureViewer.jsx"]){const dialog=readFileSync(new URL(path,import.meta.url),"utf8");assert.match(dialog,/className="ft-location-overlay"[^\n]+onPointerDown=\{e=>e\.stopPropagation\(\)\}/);assert.match(dialog,/onPointerUp=\{e=>e\.stopPropagation\(\)\}/);assert.match(dialog,/onTouchStart=\{e=>e\.stopPropagation\(\)\}/);assert.match(dialog,/onTouchEnd=\{e=>e\.stopPropagation\(\)\}/);assert.match(dialog,/onClick=\{e=>e\.stopPropagation\(\)\}/);if(path==="./LocationManager.jsx"){assert.match(dialog,/<button onClick=\{\(\)=>\{if\(allowLeave\(\)\)onClose\(\)\}\}>Close<\/button>/);assert.match(dialog,/const allowLeave=\(\)=>!draft\|\|JSON\.stringify\(draft\)===savedDraft\.current\|\|window\.confirm\("Discard unsaved place changes\?"\)/);}else assert.match(dialog,/<button onClick=\{onClose\}>Close<\/button>/);}});

test("daily activity creation requires the explicit add control",()=>{
 assert.doesNotMatch(dailyGridSource,/createDailyPlannerGestureController|setDrag\(/);
 assert.doesNotMatch(dailyGridSource,/current\.held=true;openActivity\(current\.start/);
 assert.doesNotMatch(dailyGridSource,/onPointerDown=\{pressDown\}/);
 assert.doesNotMatch(dailyGridSource,/setSelection\(current\.start\)/);assert.match(dailyGridSource,/aria-label="Add daily activity"/);
 assert.match(dailyGridSource,/<ActivityPalette draft=\{draft\}/);
 assert.match(dailyGridSource,/<TimeDial key=\{dial\} inline/);
 assert.match(dailyGridSource,/<CompactAvailabilityStyle/);
 assert.match(dailyGridSource,/save=\{onCreate\} wide=\{wide\}/);
 assert.match(source,/onCreate:\(startTime,endTime,activity\)=>onEvent\(\{date/);
 assert.match(source,/onAvailabilityAppearance:value=>setNodes/);
 const weekly=readFileSync(new URL("./ProfileAvailability.jsx",import.meta.url),"utf8");
 assert.match(weekly,/export function ActivityPalette/);
 assert.match(weekly,/<ActivityPalette draft=\{draft\}/);
});

 test("daily activity actions reuse the time wheels and compact cards retain their title",()=>{
 const actions=dailyGridSource.slice(dailyGridSource.indexOf("function Actions("),dailyGridSource.indexOf("function DailyActivityEditor("));
 assert.doesNotMatch(actions,/type="time"/);
 assert.match(actions,/<TimeDial key=\{dial\} inline=\{wide\}/);
 assert.match(actions,/onClose=\{\(\)=>setDial\(null\)\}/);
 assert.match(actions,/endMinute>startMinute/);
 assert.match(dailyGridSource,/ft-daily-card-start/);assert.match(dailyGridSource,/ft-daily-card-end/);
 const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");assert.match(css,/\.ft-daily-timed-card\.compact\{/);
 });

 test("landscape navigation has one inset owner and daily planner retains its two columns",()=>{
 const css=readFileSync(new URL("./CalendarNavigation.css",import.meta.url),"utf8");
 assert.doesNotMatch(source,/\.ft-app-shell\{top:0!important;bottom:0!important;left:0!important;right:calc/);
 assert.match(source,/className:"ft-calendar-page",style:\{"--cal-page-bg":palette.background,background:palette.background/);
 assert.match(source,/className:"ft-daily-planner-timetable"\},Timeline/);
 assert.match(source,/className:"ft-daily-planner-options"\},React\.createElement\(DailyPlannerTools/);
 assert.match(css,/\.ft-app-shell > \.ft-calendar-page \{inset:0!important/);
 assert.match(css,/\.ft-daily-planner-layout \{grid-template-columns:minmax\(0,2fr\) minmax\(0,1fr\)/);
 });

 test("daily landscape owns two independent scroll panes without a priorities card",()=>{
 const css=readFileSync(new URL("./CalendarNavigation.css",import.meta.url),"utf8");
 const extras=readFileSync(new URL("./PlannerExtras.jsx",import.meta.url),"utf8");
 assert.doesNotMatch(extras,/Top priorities|Add a priority/);
 assert.doesNotMatch(addMenuSource,/\["priority","Priority"/);
 assert.match(source,/ref:timetableScrollRef,className:"ft-daily-planner-timetable"/);
 assert.match(source,/ref:optionsScrollRef,className:"ft-daily-planner-options"/);
 assert.match(source,/timetableScrollRef\.current\?\.scrollTo/);
 assert.match(source,/optionsScrollRef\.current\?\.scrollTo/);
 const landscape=css.slice(css.lastIndexOf("@media (orientation:landscape)"));
 assert.match(landscape,/\[data-view="daily"\] \{overflow:hidden!important/);
 assert.match(landscape,/\.ft-daily-planner-layout \{height:100%;min-height:0;grid-template-rows:minmax\(0,1fr\)/);
 assert.match(landscape,/\.ft-daily-planner-timetable,\.ft-daily-planner-options \{[^}]*overflow-y:auto[^}]*overscroll-behavior-y:contain/);
 });

 test("daily toolbar opens real feature panels and condenses without altering activity records",()=>{
 const tools=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8");
 assert.match(tools,/\["condense","Condensed timeline"/);assert.match(tools,/\["tasks","Tasks"/);assert.match(tools,/\["settings","Calendar settings"/);
 assert.match(source,/onAppearance:onAvailabilityAppearance,condensed/);assert.match(dailyGridSource,/condensed\?<div className="ft-daily-condensed-list"/);
 assert.match(source,/const settingsContents=React.createElement\("div",[^\n]+,connection,/);
 assert.match(source,/dailyPanel:true/);assert.match(source,/mode:"legacy"/);
 const task=readFileSync(new URL("./TaskOrganiser.jsx",import.meta.url),"utf8");assert.match(task,/plan:"Later",sort:"Today",whenever:"Someday"/);assert.match(task,/ft-task-layout-/);
 });

 test("photo mode replaces activity content and Adventure contains activity automation",()=>{
 const tools=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("./CalendarNavigation.css",import.meta.url),"utf8");
 assert.doesNotMatch(tools,/\["detection","Activity detection"/);assert.match(tools,/contents=\{journal,photos,tasks,settings/);assert.match(source,/automation:detectionPanel/);
 assert.match(source,/photoMode\?React.createElement\(CalendarPhotoView/);assert.match(source,/monthlyContentMode==="photos"\?\[\]:overviewOnDay\(k\)/);assert.match(source,/captureDate/);
 const nav=readFileSync(new URL("./CalendarNavigation.jsx",import.meta.url),"utf8");assert.match(nav,/ft-cal-month-photo-switch/);assert.match(source,/ft-photo-journal-view-toggle/);
 const importer=readFileSync(new URL("./CalendarPhotoImport.jsx",import.meta.url),"utf8");assert.match(importer,/jpegCaptureStamp/);assert.match(importer,/datetime-local/);
 });

 test("combined calendar keeps photos separate from activity text in each view",()=>{
 const grid=readFileSync(new URL("./DailyActivityGrid.jsx",import.meta.url),"utf8");const week=readFileSync(new URL("./WeeklyCalendar.jsx",import.meta.url),"utf8");const weekTime=readFileSync(new URL("./WeeklyTimeline.jsx",import.meta.url),"utf8");const life=readFileSync(new URL("./LifeTimeline.jsx",import.meta.url),"utf8");const css=readFileSync(new URL("./CalendarPhotoView.css",import.meta.url),"utf8");
 assert.match(source,/v==="activities"\?"combined":v==="combined"\?"photos":"activities"/);assert.match(source,/calendarPhotos:combinedMode\?pics\[date\]/);assert.match(grid,/const photoRail=shownPhotos.length>0&&remainingPhotos.length>0&&<CalendarPhotoRail photos=\{remainingPhotos\}/);assert.match(grid,/const photosOnLeft=!collage&&remainingPhotos.length>0/);assert.match(grid,/\{photosOnLeft&&photoRail\}<main ref=\{quickAddGrid\}/);assert.match(grid,/\{collage&&photoRail\}<\/main>\{annotationGroups.length>0/);assert.match(grid,/ft-daily-condensed-photo/);assert.match(week,/<CalendarPhotoStrip photos=\{photos\[key\]\} photoSettings=/);assert.match(weekTime,/100% - 88px/);assert.match(weekTime,/<CalendarPhotoRail photos=\{photos\[key\]\}/);assert.match(source,/ft-month-photo-cell-events/);assert.match(life,/<CalendarPhotoTile photo=\{photoById.get\(row.id\)\}/);assert.match(css,/\.ft-cal-photo-tile\{border-radius:12px\}/);
 });

 test("calendar photo preferences persist and apply to the photo rails and monthly collage",()=>{const view=readFileSync(new URL("./CalendarPhotoView.jsx",import.meta.url),"utf8");assert.match(source,/ft_calendar_photo_layout_v1/);assert.match(source,/React.createElement\(CalendarPhotoSettings/);assert.match(source,/React.createElement\(MonthPhotoCollage/);assert.match(view,/collageLanes\(photos\.filter\(photo=>positionMinute\(photo\)>=cut\),settings,positionMinute\)/);assert.match(view,/top:Math\.max\(0,at\(minute\)-size\/2\)/);assert.match(dailyGridSource,/<CalendarPhotoRail[^>]*at=\{axis\?hourAt:at\}/);assert.match(view,/max="75"/);assert.match(view,/max="12"/);});

 test("calendar navigation avoids repeated daily and weekly dates and removes weekly per-day add buttons",()=>{const nav=readFileSync(new URL("./CalendarNavigation.jsx",import.meta.url),"utf8"),week=readFileSync(new URL("./WeeklyCalendar.jsx",import.meta.url),"utf8");assert.match(nav,/ft-cal-date-centre-label/);assert.match(nav,/ft-cal-date-centre/);assert.match(nav,/!isToday/);assert.ok(nav.indexOf('className="ft-cal-date-centre"')<nav.indexOf('className="ft-cal-today"'));assert.doesNotMatch(week,/className="ft-week-add"/);assert.match(week,/onClick=\{\(\)=>onDay\(key\)\}/);});

 test("estimated sleep uses a compact asterisk label in both calendar layouts",()=>{
 assert.match(dailyGridSource,/const sleepCard=\{[^\n]*title:mainSleep\?\.estimated\?"Sleep\*":mainSleep\?\.flightMins>0\?"Flight sleep":"Sleep"/);
 // Both views consume the same card title instead of independently choosing a label.
 assert.match(dailyGridSource,/visibleDailyCards\([^\n]*,sleepCard\]/);
 assert.match(dailyGridSource,/ft-condensed-title[^\n]*\{c\.title\}\{c\.continuesTo&&" ↓"\}\{c\.kind==="main-sleep"/);
 assert.match(dailyGridSource,/ft-daily-sleep-title[^\n]*<span>\{sleepCard\.title\}<\/span>/);
 assert.match(dailyGridSource,/This is not measured sleep/);
 });

 test("sleep button explicitly requests phone history independently of Health Connect and reports missing access",()=>{const phone=readFileSync(new URL("./PhoneSleep.jsx",import.meta.url),"utf8");assert.match(dailyGridSource,/phoneSleep\.refresh\(\{interactive:true\}\)/);assert.match(dailyGridSource,/if\(canHealthRefresh\)await onRefreshHealth\(\)/);assert.match(dailyGridSource,/phoneSleep\.status/);assert.match(phone,/if\(interactive\)await plugin.openSettings\(\)/);assert.match(phone,/No phone history available for this date/);assert.match(phone,/window.confirm\(/);});

 test("calendar reads archived measured sleep for the selected day and refreshes it independently",()=>{assert.match(dailyGridSource,/useMeasuredSleep\(day,now.date,healthData\?\.sleepSegments,axis\)/);assert.match(dailyGridSource,/measuredSleep\.refresh\(\{interactive:true\}\)/);assert.match(source,/rememberSleep\(localStorage,normalizeSleepSamples\(sleepSamples\)\)/);});

test("calendar remembers combined photo mode and task editors offer repeat saves",()=>{assert.match(source,/localStorage\.getItem\("ft_calendar_content_mode_v1"\)/);assert.match(source,/localStorage\.setItem\("ft_calendar_content_mode_v1",contentMode\)/);assert.match(dailyGridSource,/shortEventDuration\(c.start,c.end\)/);assert.match(addMenuSource,/submitShopping\(e,true\)/);assert.match(readFileSync(new URL("./TaskOrganiser.jsx",import.meta.url),"utf8"),/onCreateActivity\(target,c.id\)/);});

test("activity start and end labels are left-aligned, while More continues task entry",()=>{const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");assert.match(css,/\.ft-daily-card-end\{justify-self:start;text-align:left\}/);const task=readFileSync(new URL("./TaskOrganiser.jsx",import.meta.url),"utf8");assert.match(task,/onSave\(form,true\)\}>More/);assert.match(addMenuSource,/submitShopping\(e,true\)\}>More/);});

test("short calendar bars include imported health workouts, not only editable events",()=>{assert.match(dailyGridSource,/\.\.\.workouts,sleepCard/);assert.doesNotMatch(dailyGridSource,/c.event&&shortEventDuration/);assert.match(dailyGridSource,/c.kind!=="main-sleep"&&shortEventDuration\(c.start,c.end\)/);assert.match(dailyGridSource,/Math.max\(shortEventDuration\(c.start,c.end\)\?18:12/);});

test("calendar names are independently centred and the selected tab shares the full page canvas",()=>{const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8"),nav=readFileSync(new URL("./CalendarNavigation.jsx",import.meta.url),"utf8");assert.match(css,/\.ft-daily-timed-card \.ft-daily-card-title\{position:absolute;left:50%;top:50%;transform:translate\(-50%,-50%\)/);assert.doesNotMatch(nav,/ft-cal-tab-band/);const navCss=readFileSync(new URL("./CalendarNavigation.css",import.meta.url),"utf8");assert.match(navCss,/\.ft-calendar-page \.ft-calendar-scroll\{background:var\(--cal-page-bg\)/);assert.match(source,/"--cal-page-bg":palette.background/);assert.match(navCss,/button\[aria-current="page"\]\{background:var\(--cal-page-bg\)/);assert.match(dailyGridSource,/touchAction:"pan-y"/);assert.match(dailyGridSource,/if\(action\)open\(c.event/);assert.match(dailyGridSource,/onLostPointerCapture/);});

test("monthly calendar has independent photo mode and compact untimed cards",()=>{const nav=readFileSync(new URL("./CalendarNavigation.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("./CalendarPhotoView.css",import.meta.url),"utf8");assert.match(source,/ft_monthly_content_mode_v1/);assert.match(source,/onMonthlyPhotoMode:\(\)=>setMonthlyContentMode/);assert.match(nav,/const MonthlyPhotoIcon=Camera/);assert.match(source,/birthdayColour="#d8a1bd"/);assert.match(source,/items.slice\(0,2\)/);assert.match(source,/ft-month-event-title/);const cell=source.slice(source.indexOf('const photosForDay=monthlyContentMode'),source.indexOf('const updateLocalEvent='));assert.doesNotMatch(cell,/event\.startTime|event\.endTime/);assert.match(css,/-webkit-line-clamp:2/);});

test("monthly labels use learned keywords without replacing full event titles",()=>{const editor=readFileSync(new URL("./EventEditor.jsx",import.meta.url),"utf8");assert.match(source,/title:continuationLabel\(event,monthlyEventTitle\(event,shortTitlePreferences\)\),fullTitle:continuationLabel\(event\)/);assert.match(source,/title:item.fullTitle\|\|item.title/);assert.match(source,/window.addEventListener\(SHORT_TITLE_EVENT,refresh\)/);assert.match(editor,/Monthly short title/);assert.match(editor,/rememberShortTitle\(localStorage,draft.title,draft.shortTitle\)/);assert.match(dailyGridSource,/Save monthly title/);assert.match(dailyGridSource,/rememberShortTitle\(localStorage,event.title,shortName\)/);});

test("location recording intent survives process death and health permission is checked without prompting",()=>{const recorder=readFileSync(new URL("./locationRecorder.js",import.meta.url),"utf8"),native=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/LocationRecorderPlugin.java",import.meta.url),"utf8"),service=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/LocationRecordingService.java",import.meta.url),"utf8");assert.match(native,/putBoolean\("enabled",true\)/);assert.match(native,/putBoolean\("enabled",false\)/);assert.match(native,/void restore\(PluginCall call\)/);assert.match(service,/getBoolean\("enabled",false\)/);assert.match(recorder,/status.enabled&&!status.running&&status.permission/);assert.match(source,/healthRequestPermission\(false\)/);assert.match(source,/if\(interactive&&/);assert.match(source,/if\(!fresh\)\{showToast\("No new health readings/);assert.match(source,/finally\{healthFetchLock.current=false;setHealthLoading\(false\)\}/);});

test("daily planner keeps location stays in an independent time-aligned rail",()=>{assert.match(dailyGridSource,/dailyLocationBlocks\(\{day,visits,places,templates/);assert.match(dailyGridSource,/locationOn=useLocationLane\(\)/);assert.doesNotMatch(dailyGridSource,/kind:"potential-location"/);assert.match(dailyGridSource,/className="ft-daily-location-lane"/);assert.match(dailyGridSource,/placeLocationBlocks\(locationBlocks,cut\)/);assert.match(dailyGridSource,/stage=\{stageLocation\}/);assert.match(source,/locationTasks:tasks,locationEvents:events,setLocationTasks:setTasks,setLocationEvents:setEvents/);});

test("daily location rail uses slim vertical labels and keeps the full activity column",()=>{const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");assert.match(css,/\.ft-daily-time-grid\.with-location-lane\{grid-template-columns:50px minmax\(0,1fr\) 32px\}/);assert.match(css,/\.ft-daily-location-stay>span\{writing-mode:vertical-rl;text-orientation:sideways/);assert.match(dailyGridSource,/aria-label=\{v.name\+" "\+time\(v.start\)/);});

test("Adventure has a separate persistent location visibility toggle shared with daily timelines",()=>{const tools=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8"),hook=readFileSync(new URL("./useLocationLane.js",import.meta.url),"utf8");const viewer=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.doesNotMatch(tools,/className="ft-adventure-split"/);assert.match(viewer,/extraMapOptions=\{<div[^>]*>[^]*?<button type="button" aria-pressed=\{locationOn\} onClick=\{toggleLocationLane\}>Locations on Daily timeline:/);assert.doesNotMatch(viewer,/checked=\{locationOn\} onChange=\{toggleLocationLane\}/);const plot=readFileSync(new URL("./LocationManager.jsx",import.meta.url),"utf8");assert.match(plot,/className="ft-map-tools" hidden=\{!externalSettings&&!toolsOpen\}[^]*?\{extraMapOptions\}/);assert.match(tools,/onClick=\{\(\)=>setMapOpen\(v=>!v\)\}/);assert.match(hook,/ft_daily_location_overlay_v1/);assert.match(hook,/useSyncExternalStore\(subscribe,snapshot/);assert.doesNotMatch(dailyGridSource,/className="ft-daily-location-toolbar"/);});

test("Adventure offers duration markers, chronological stays and integrated activity review",()=>{const view=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.match(view,/paths=\{route.segments\}/);assert.match(view,/simpleRoute=\{simpleRoute\}/);assert.match(view,/adventurePlaceMarkers\(displayStops\)/);assert.match(view,/const displayStops=stops.map/);assert.match(view,/Group buildings/);assert.match(view,/resolvedAdventureZones\(allStops\)/);assert.match(view,/adventureTimelineRows\(\[\.\.\.displayStops,\.\.\.journeys\]/);assert.match(view,/estimateJourneys\(day,points,resolved,regions,places\)/);assert.match(view,/<WalletEvidencePanel/);assert.match(view,/<JourneyRecordEditor/);assert.match(view,/activeId===m.id/);assert.match(view,/resolveAdventureSelection\(timelineRows,selected,selectionAnchor\)/);assert.match(view,/sheetOpen&&<aside className="ft-adventure-editor-sheet"/);assert.match(view,/aria-expanded=\{activeId===m.id&&sheetOpen\}/);assert.match(readFileSync(new URL("./AdventureReview.css",import.meta.url),"utf8"),/\.ft-adventure-editor-sheet\{position:fixed/);assert.match(view,/makeAdventureEdit/);assert.match(readFileSync(new URL("./JourneyRecordEditor.jsx",import.meta.url),"utf8"),/aria-label="Journey details"/);assert.match(view,/ft-adventure-zone-label/);assert.doesNotMatch(view,/Locations are not activities/);assert.match(view,/Recording & automated activities/);assert.match(view,/Hide irrelevant stay/);assert.match(view,/Choose exact pin/);assert.match(view,/Restore/);});

test("place-aware recording keeps location-only places eligible and retains frequent boundary checks",()=>{
 const recorder=readFileSync(new URL("./locationRecorder.js",import.meta.url),"utf8");
 const service=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/LocationRecordingService.java",import.meta.url),"utf8");
 assert.match(recorder,/p.status==="recognised"&&Number.isFinite\(p.lat\)/);
 assert.doesNotMatch(recorder,/visitRule\(p\).enabled/);
 assert.match(service,/TRAVEL_INTERVAL=15_000L, KNOWN_GPS_INTERVAL=60_000L, KNOWN_NETWORK_INTERVAL=30_000L/);
 assert.match(service,/distance>=fix.getAccuracy\(\)\+5&&!hasContainingParent/);assert.match(service,/stayQuiet=distance>fix.getAccuracy\(\)/);assert.match(service,/return radius-distance\[0\]/);assert.match(service,/optJSONArray\("boundary"\)/);assert.match(service,/LocationManager.PASSIVE_PROVIDER/);assert.match(service,/if\(!quiet\|\|!LocationManager.GPS_PROVIDER.equals\(fix.getProvider\(\)\)\|\|!freshAccurate\(fix\)\)return/);assert.match(service,/requestGps\(lowPower\?KNOWN_GPS_INTERVAL:TRAVEL_INTERVAL\)/);assert.match(service,/samplingHandler.postDelayed\(gpsFallback,Math.max\(0L,KNOWN_GPS_INTERVAL-ageMs\)\)/);
 assert.match(service,/if\(!quietPlaceExists\|\|!stayQuiet\)changeMode\(false,""\)/);
 assert.match(service,/fix.getTime\(\)-candidateSince>=60_000L/);
 assert.match(service,/pointQueue.add\(fix\)/);
});

test("daily photo arrangement remains independent of location lane and concurrent activities",()=>{
 const css=readFileSync(new URL("./CalendarPhotoView.css",import.meta.url),"utf8");
 assert.match(dailyGridSource,/const collage=photoLayout\(photoSettings\).placement==="overlap"/);
 assert.doesNotMatch(dailyGridSource,/const collage=!locationOn/);
 assert.match(dailyGridSource,/photoShared\(c\)/);
 assert.match(css,/\.ft-daily-time-grid\.photo-overlap\.with-location-lane\{grid-template-columns:50px minmax\(0,1fr\) 32px\}/);
 assert.match(css,/\.ft-daily-time-grid\.photo-overlap \.ft-photo-overlap-rail\{position:absolute;right:0;top:0/);
});

test("daily photo previews fill their frames, full-size images stay uncropped, and location labels face the opposite direction",()=>{
 const css=readFileSync(new URL("./CalendarPhotoView.css",import.meta.url),"utf8"),dailyCss=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8"),adventure=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");
 assert.match(css,/\.ft-daily-time-grid \.ft-cal-photo-rail \.ft-cal-photo-tile:not\(\.ft-watch-poster-tile\) img\{object-fit:cover;object-position:center/);
 assert.match(css,/\.ft-cal-photo-overlay>img\{[^}]*object-fit:contain/);
 assert.match(css,/\.ft-cal-photo-tile\.ft-watch-poster-tile img\{object-fit:cover/);
 assert.match(css,/\.ft-cal-photo-tile\.ft-watch-poster-tile\{aspect-ratio:16\/9/);
 assert.doesNotMatch(css,/max-width:calc\(100cqw - 10px\)/);
 assert.match(dailyCss,/\.ft-daily-location-stay>span\{[^}]*transform:rotate\(180deg\)/);
 assert.match(adventure,/<strong>Unidentified<\/strong>/);
});

test("Adventure multi-select exposes journey merge alongside same-location corrections",()=>{const view=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.match(view,/onPointerDown=\{e=>holdRow\(e,m\)\}/);assert.match(view,/applySameJourneySelection\(day,timelineRows,multi,journeyDraft/);assert.match(view,/journeyMulti\?confirmSameJourney:confirmSameLocation/);assert.match(view,/Same journey/);assert.match(view,/range.includesStay&&!window.confirm/);});

import {WALKING_STEPS,RUNNING_STEPS,journeyArrowLayout} from "./journeyArrowModel.js";
test("daily journey rail uses shared downward arrows with fixed-size central mode icons",()=>{
 assert.match(dailyGridSource,/<JourneyArrow mode=\{j.mode\} height=\{h\}\/>/);
 const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8"),arrow=readFileSync(new URL("./JourneyArrow.jsx",import.meta.url),"utf8"),arrowCss=readFileSync(new URL("./JourneyArrow.css",import.meta.url),"utf8");
 assert.match(css,/\.ft-daily-location-stay\{border-width:3px/);
 assert.match(arrow,/<JourneyModeIcon mode=\{mode\} size=\{18\}/);
 assert.match(arrowCss,/\.ft-journey-mode-icon\{[^}]*top:50%/);
 assert.match(arrowCss,/\.ft-journey-arrowhead\{[^}]*bottom:0/);
 assert.deepEqual(journeyArrowLayout("walking",35),{showIcon:false,short:false});
 assert.deepEqual(journeyArrowLayout("walking",36),{showIcon:true,short:false});
 assert.deepEqual(journeyArrowLayout("unknown",80),{showIcon:false,short:false});
 assert.deepEqual(journeyArrowLayout("train",5),{showIcon:false,short:true});
 assert.deepEqual(WALKING_STEPS.map(s=>s.y),[12,12]);
 assert.deepEqual(WALKING_STEPS.map(s=>s.angle),[0,0]);
 assert.equal(RUNNING_STEPS.length,3);
 assert.equal(RUNNING_STEPS[0].x,RUNNING_STEPS[2].x);
 assert.notEqual(RUNNING_STEPS[0].x,RUNNING_STEPS[1].x);
 assert.ok(RUNNING_STEPS[0].y<RUNNING_STEPS[1].y&&RUNNING_STEPS[1].y<RUNNING_STEPS[2].y);
 parse(arrow,{sourceType:"module",plugins:["jsx"]});
});

import {sampleTemplates,validateTemplate,applySchoolDays,schoolDates,updateSchoolDay} from "./schoolDayModel.js";
test("school templates produce independent unconfirmed nested work days and prevent duplicates",()=>{
 const [a,b]=sampleTemplates();assert.equal(a.slots.length,8);assert.equal(b.slots.length,9);assert.throws(()=>validateTemplate({...a,slots:[a.slots[0],{...a.slots[1],start:"08:45"}]}));
 const dates=schoolDates("2026-12-07","2026-12-18",[1,2,3,4,5],true);assert.equal(dates.length,5);
 const result=applySchoolDays([],a,dates,d=>"school:"+d);assert.equal(result.added,5);assert.equal(applySchoolDays(result.events,b,dates,d=>d).added,0);
 const first=result.events[0],draft={...a,slots:a.slots.map((s,i)=>i===1?{...s,subjectId:"maths",className:"8A"}:s)};
 const edited=updateSchoolDay(first,draft);assert.equal(edited.schoolDay.slots[1].subjectId,"maths");assert.equal(result.events[1].schoolDay.slots[1].subjectId,"");assert.equal(edited.plannerStatus,"planned");
});

test("mood is a daily toolbar panel with timeline visibility inside, and sleep arrow is left",()=>{
 const tools=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8"),mood=readFileSync(new URL("./StateOfMind.jsx",import.meta.url),"utf8"),css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");
 assert.match(tools,/\["mood","Mood",Smile\]/);assert.match(source,/mood:React.createElement\(MoodLogPanel/);assert.match(mood,/Show mood on timeline/);assert.match(dailyGridSource,/const moodLane=useMoodLane\(\)/);assert.doesNotMatch(dailyGridSource,/ft-mood-daily-tools/);assert.match(css,/\.ft-daily-early-chevron\{left:1px;right:auto\}/);
});

test("daily and weekly use the same activity layout control and keep independent preferences",()=>{
 const daily=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8");
 const weekly=readFileSync(new URL("./WeeklyCalendar.jsx",import.meta.url),"utf8");
 const button=readFileSync(new URL("./CalendarCompressionButton.jsx",import.meta.url),"utf8");
 const availability=readFileSync(new URL("./AvailabilityOverlay.jsx",import.meta.url),"utf8");
 assert.match(button,/<CalendarTimeLayoutIcon compact=\{!compressed\}/);assert.doesNotMatch(button,/Maximize|Minimize/);assert.match(button,/M5.5 16.8h13M5.5 19.2h13/);
 assert.match(daily,/<CalendarCompressionButton key=\{id\} compressed=\{condensed\} onToggle=\{onCondense\}/);
 assert.match(weekly,/<CalendarCompressionButton compressed=\{mode==="events"&&!selectedPeople.length\}/);
 assert.match(weekly,/disabled=\{selectedPeople.length>0\|\|contentMode==="photos"\}/);
 assert.match(weekly,/photoContent&&!selectedPeople.length\?photoContent:mode==="day"\|\|selectedPeople.length>0/);
 assert.match(availability,/toolbarExtras\?"ft-daily-tool-row":"ft-av-toolbar"/);
 assert.match(source,/localStorage\.getItem\("ft_daily_condensed_v1"\)/);
 assert.match(source,/localStorage\.setItem\("ft_daily_condensed_v1",String\(value\)\)/);
 assert.match(source,/onModeChange:changeWeekMode,contentMode,onPhotoMode:/);
 assert.match(source,/localStorage\.setItem\("friendshiptree_week_view_v1",value\)/);
 for(const code of [daily,weekly,button,availability])parse(code,{sourceType:"module",plugins:["jsx"]});
});

test("all calendar photo controls use the camera and stacked rails use bounded text labels",()=>{
 const nav=readFileSync(new URL("./CalendarNavigation.jsx",import.meta.url),"utf8");
 const weekly=readFileSync(new URL("./WeeklyCalendar.jsx",import.meta.url),"utf8");
 const label=readFileSync(new URL("./StackCategoryLabel.jsx",import.meta.url),"utf8");
 const daily=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8");
 assert.match(nav,/const MonthlyPhotoIcon=Camera/);
 assert.match(weekly,/const PhotoIcon=Camera/);
 assert.match(daily,/\["photos","Photo journal",Camera\]/);
 assert.match(source,/React.createElement\(StackCategoryLabel,\{label:dim.label,color:mapIdentityPaint/);
 assert.match(source,/fill:paint.fill,fillOpacity:paint.fillOpacity,stroke:gColor/);
 assert.match(label,/fontWeight:900/);
 assert.match(label,/>\{label\}<\/span>/);
 assert.doesNotMatch(label,/emoji|Icon|weeklyScore|memberCount/);
 assert.match(label,/position:"sticky"/);
 assert.match(label,/categoryLabelStickyTop\(scroll.clientHeight,extent\)/);
 assert.doesNotMatch(label,/addEventListener\("scroll"|scrollTop|\.getBoundingClientRect\(/);
 assert.match(label,/overflowAnchor:"none"/);
 assert.match(source,/overflow:"clip",overflowAnchor:"none",zIndex:2/);
 parse(label,{sourceType:"module",plugins:["jsx"]});
});

import {categoryLabelStickyTop,categoryLabelFontSize} from "./stackCategoryLabelModel.js";
test("native sticky category slot is centred in the scroll viewport",()=>{
 assert.equal(categoryLabelStickyTop(600,100),250);
 assert.equal(categoryLabelStickyTop(400,100),150);
 assert.equal(categoryLabelStickyTop(80,100),0);
 assert.equal(categoryLabelFontSize(32,14),21);
 assert.ok(categoryLabelFontSize(22,18)<categoryLabelFontSize(32,18));
 assert.ok(categoryLabelFontSize(32,18)*1.1+8<=32);
});

test("Stack locks horizontal movement and fits the staggered grid",()=>{
 const stack=source.slice(source.indexOf('const BAND_W='),source.indexOf('feedShowSettings&&React.createElement(React.Fragment',source.indexOf('const BAND_W=')));
 assert.match(stack,/overflowX:"hidden",overscrollBehaviorX:"none"/);
 assert.match(stack,/stackedLandscape\?"auto":"pan-y"/);
 assert.match(stack,/availW\/\(\(COLS-1\)\*1\.5\+2\.75\)/);
 assert.match(stack,/const stripW=availW/);
 assert.match(stack,/background:habitPaint.background/);
 assert.match(stack,/fill:designPalette.text/);
 assert.match(stack,/groupColour\(designPalette,node.personalColor\)/);
});
test("Stack uses existing health interfaces and reserves one consistent header height",()=>{
 const stack=source.slice(source.indexOf('const BAND_W='),source.indexOf('feedShowSettings&&React.createElement(React.Fragment',source.indexOf('const BAND_W=')));
 const overview=readFileSync(new URL("./StackHealthOverview.jsx",import.meta.url),"utf8");
 assert.match(stack,/React.createElement\(StackHealthOverview,/);
 assert.doesNotMatch(stack,/const HEALTH_METRICS=|const HEALTH_COLORS=|==="health"\?148/);
 assert.match(stack,/healthCardsExtra=dimKey==="health"\?STACK_HEALTH_HEIGHT:0/);
 assert.match(stack,/yOffsetForDrop=cDimKey==="health"\?STACK_HEALTH_HEIGHT\+50:50/);
 for(const component of ["SleepBars","SleepInsights","StateOfMind","BodyComposition"]){
  assert.ok(new RegExp("<"+component+"(?:\\s|/|>)").test(overview),component+" reused");
 }
 assert.match(overview,/readinessFromSources\(day,main,measured.archive,recovery.vitals,google\)/);
 assert.match(overview,/readBody\(localStorage\)/);
 assert.match(overview,/background:p.surface,color:p.text/);
 parse(overview,{sourceType:"module",plugins:["jsx"]});
});

test("sticky Stack labels do not depend on asynchronous visibility and habits use the shared paint",()=>{
 const label=readFileSync(new URL("./StackCategoryLabel.jsx",import.meta.url),"utf8"),settings=readFileSync(new URL("./AppearanceSettings.jsx",import.meta.url),"utf8");
 assert.doesNotMatch(label,/IntersectionObserver|\.style\.opacity|intersectionRatio/);
 assert.match(label,/position:"sticky"/);
 assert.match(source,/habitCardPaint\(designPalette,dim.color\)/);
 assert.match(source,/React.createElement\(HabitIcon,\{glyph:cat.icon,palette:designPalette\}\)/);
 assert.match(settings,/<HabitIcon glyph=\{icon\} palette=\{p\}\/>/);
 const icon=readFileSync(new URL("./HabitIcon.jsx",import.meta.url),"utf8");
 assert.match(icon,/remapHabitPixels\(pixels.data,mode,palette\)/);
 parse(icon,{sourceType:"module",plugins:["jsx"]});
 assert.match(source,/habitPaint.progressBackground\(progress\)/);
 assert.match(settings,/aria-label="Live habit icon preview"/);
 assert.match(settings,/habitIconMode:id/);
 parse(settings,{sourceType:"module",plugins:["jsx"]});
});

test("food uses the boxed daily tool row without standalone timeline log controls",()=>{
 const tools=readFileSync(new URL("./DailyPlannerTools.jsx",import.meta.url),"utf8");
 assert.match(tools,/\["food","Food log",Apple\]/);
 assert.match(tools,/food:<DailyLogControls/);
 assert.doesNotMatch(dailyGridSource,/<DailyLogControls/);
});
test("expanded sleep metrics anchor to the full card bottom right; journal tiles fill the frame",()=>{
 const css=readFileSync(new URL("./CalendarPhotoView.css",import.meta.url),"utf8");
 assert.match(dailyGridSource,/expandedCard\?" expanded-sleep":photoShared/);
 assert.match(dailyGridSource,/position:"absolute",right:0,bottom:0,width:"75%"/);
 assert.match(css,/\.ft-cal-photo-tile:not\(\.ft-watch-poster-tile\) img\{object-fit:cover/);
});

test("quick-add menus share measured navigation geometry and adaptive branching",()=>{
 const branch=readFileSync(new URL("./AddBranchMenu.jsx",import.meta.url),"utf8");
 const calendar=readFileSync(new URL("./CalendarAddMenu.jsx",import.meta.url),"utf8");
 assert.ok(source.includes('"data-ft-add-tab":isAddTab?"true":undefined'));
 assert.ok(branch.includes('[data-ft-add-tab="true"]'));
 assert.match(branch,/getBoundingClientRect\(\)/);
 const layout=readFileSync(new URL("./quickAddLayout.js",import.meta.url),"utf8");
 assert.match(branch,/quickAddLayout\(w,h,nav\?\.getBoundingClientRect\(\),add\?\.getBoundingClientRect\(\)\)/);
 assert.match(layout,/QUICK_ADD_TILE=54/);
 assert.match(layout,/flexDirection:"row-reverse"/);
 assert.match(layout,/alignItems:"flex-end"/);
 for(const code of [branch,calendar]){
  assert.ok(code.includes("{anchorStyle,rowStyle:quickAddRowStyle,presetsStyle:quickAddPresetsStyle}=useQuickAddAnchor()"));
  assert.ok(code.includes("width:QUICK_ADD_TILE,height:QUICK_ADD_TILE")||code.includes("width:edge,height:edge,minWidth:edge"));
  assert.ok(code.includes("style={quickAddRowStyle}"));
  assert.ok(code.includes("style={quickAddPresetsStyle}"));
  assert.ok(!code.includes("50% - 110px"));
  parse(code,{sourceType:"module",plugins:["jsx"]});
 }
});

import {snapQuickAddMinute,quickAddTime,timedQuickAddKinds} from "./calendarQuickAddDrag.js";
test("quick-add drop times snap to the nearest 15 minutes, within the visible day",()=>{
 assert.equal(quickAddTime(snapQuickAddMinute(10*60+7)), "10:00");
 assert.equal(quickAddTime(snapQuickAddMinute(10*60+8)), "10:15");
 assert.equal(quickAddTime(snapQuickAddMinute(361,367)), "06:15");
 assert.equal(quickAddTime(snapQuickAddMinute(1439)), "23:45");
 assert.ok(timedQuickAddKinds.includes("watch"));
 assert.ok(!timedQuickAddKinds.includes("shopping"));
});
test("quick-add drag captures the pointer, rejects invalid drops and passes the selected time to editors",()=>{
 const gesture=readFileSync(new URL("./calendarQuickAddDrag.js",import.meta.url),"utf8");
 const watch=readFileSync(new URL("./WatchJournal.jsx",import.meta.url),"utf8");
 const food=readFileSync(new URL("./QuickFoodDrink.jsx",import.meta.url),"utf8");
 const photo=readFileSync(new URL("./CalendarPhotoImport.jsx",import.meta.url),"utf8");
 assert.match(gesture,/setPointerCapture\(e.pointerId\)/);
 assert.match(gesture,/onPointerCancel:/);
 assert.match(gesture,/if\(valid\)onDrop\(kind,target\)/);
 assert.match(gesture,/elementsFromPoint\(x,y\)/);
 assert.match(addMenuSource,/\.\.\.handlers\(key\)/);
 assert.match(addMenuSource,/initialStart=\{dropTime\}/);
 assert.match(addMenuSource,/if\(id==="task"\)\{onEvent\(target.day,target.time\);onClose\(\);\}/);
 assert.match(addMenuSource,/<JournalEntryEditor[^>]+initialTime=\{dropTime\}/);
 assert.match(source,/onEvent:\(date,startTime="",endTime=""\)=>setDraft\(\{date,[^}]+startTime,endTime\}\)/);
 assert.match(dailyGridSource,/snapQuickAddMinute\(raw,cut\)/);
 assert.match(dailyGridSource,/data-ft-quick-add-grid=\{day\}/);
 assert.match(watch,/addOnly\?initial\(day,initialStart\):null/);
 assert.match(watch,/initial\(d.day,d.start\)/);
 assert.match(food,/initialFoodEditorTime\(initialTime,target,mealCategory\)/);
 assert.match(addMenuSource,/initialTime=\{dropTime\}/);
 assert.match(photo,/journalPhotoTimeChoices\(day,capture,fallback,initialTime,/);
 assert.match(photo,/preferredJournalPhotoTime\(choices\)/);
 assert.match(photo,/stamp:preferred\?\.stamp/);
 for(const code of [gesture,watch,food,photo,addMenuSource,dailyGridSource])parse(code,{sourceType:"module",plugins:["jsx"]});
});

import {quickAddLayout} from "./quickAddLayout.js";
test("quick add uses measured side rail even in portrait; branches inward and then perpendicular",()=>{
 const w=900,h=1400,n={left:824,right:900,top:0,bottom:1400,width:76,height:1400},a={left:824,right:900,top:1150,bottom:1226,width:76,height:76};
 const right=quickAddLayout(w,h,n,a);
 assert.equal(right.side,true);assert.equal(right.anchorStyle.right,84);assert.equal(right.anchorStyle.flexDirection,"row-reverse");
 assert.equal(right.rowStyle.flexDirection,"column-reverse");assert.ok(right.anchorStyle.maxHeight>54);
 assert.equal(w-right.anchorStyle.right,n.left-8);
 assert.equal(right.anchorStyle.maxWidth,808);
 const left=quickAddLayout(w,h,{...n,left:0,right:76},{...a,left:0,right:76,top:150,bottom:226});
 assert.equal(left.anchorStyle.left,84);assert.equal(left.anchorStyle.flexDirection,"row");assert.equal(left.rowStyle.flexDirection,"column");assert.equal(left.anchorStyle.top,161);
});
test("bottom bar retains vertical primary row and horizontal sub-branches",()=>{
 const result=quickAddLayout(412,890,{left:0,right:412,top:820,bottom:890,width:412,height:70},{left:309,right:412,top:820,bottom:890,width:103,height:70});
 assert.equal(result.side,false);assert.equal(result.anchorStyle.bottom,78);assert.equal(result.anchorStyle.flexDirection,"column");assert.equal(result.rowStyle.flexDirection,"row-reverse");assert.ok(result.anchorStyle.maxHeight>5*54);
});

test("daily view ends after the selected date without a second-day preview",()=>{assert.doesNotMatch(source,/nextTimeline|setNextOpen/);assert.match(source,/className:"ft-daily-planner-timetable"\},Timeline\(\{date:day\}\)\)/);assert.match(dailyGridSource,/<DailyReviewPanel key=\{day\} selectedDay=\{day\} compact/);});

test("map quick-add opens once on click, suppresses post-drag clicks and guards backdrop dismissal",()=>{
 const nav=source.slice(source.indexOf('"data-ft-add-tab":isAddTab'),source.indexOf('"data-ft-add-tab":isAddTab')+3900);
 assert.match(nav,/onClick:e=>\{if\(tab.action\)\{if\(isAddTab&&suppressBottomAddClick.current/);
 assert.match(nav,/tab.action\(\)/);
 assert.match(nav,/if\(d\?\.moved\)\{suppressBottomAddClick.current=true/);
 assert.doesNotMatch(nav,/else\{setShowAddMenu\(p=>!p\)\}/);
 assert.match(nav,/onPointerCancel:isAddTab/);
 const menu=readFileSync(new URL("./AddBranchMenu.jsx",import.meta.url),"utf8");
 assert.match(menu,/backdropPress.current\|\|e.detail===0/);
 assert.equal((menu.match(/aria-label="Close add menu" \{\.\.\.backdrop\}/g)||[]).length,2);
});

import {journalPhotoTimeChoices as photoTimeChoicesForDrag} from "./calendarPhotoModel.js";
test("photo time choices preserve the explicit timeline drop time independently of capture and file dates",()=>{
 const choices=photoTimeChoicesForDrag("2026-12-18","2026-12-17T15:00:00","2026-12-19T10:42","20:15",[]);
 assert.equal(choices.find(c=>c.source==="selected-time").stamp,"2026-12-18T20:15");
 assert.equal(choices.find(c=>c.source==="capture").stamp,"2026-12-17T15:00");
 assert.equal(choices.find(c=>c.source==="file-modified").stamp,"2026-12-19T10:42");
 assert.equal(photoTimeChoicesForDrag("2026-12-18","","2026-12-19T10:42","20:15",[])[0].stamp,"2026-12-18T20:15");
});

import postcss from "postcss";
test("journey and daily stylesheets parse as valid CSS before production build",()=>{for(const path of ["./DailyActivityGrid.css","./AdventureReview.css","./JourneyArrow.css"]){const content=readFileSync(new URL(path,import.meta.url),"utf8");assert.doesNotThrow(()=>postcss.parse(content),path);}});

test("daily location editor receives the same photo and journal evidence as the full Journey Tidier",()=>{assert.match(dailyGridSource,/initialJourneyId=\{journeySelection\} healthData=\{healthData\} photos=\{attendancePhotos\} journalNotes=\{journalNotes\}/);assert.match(dailyGridSource,/eventAttendeeIds\(e,people\)/);assert.doesNotMatch(dailyGridSource,/<DailyAttendeeRail/);});
test("landscape viewing art fits inside its timed bar in Daily view",()=>{assert.match(dailyGridSource,/watchVisualBounds\(c,at,cut,height,true\)/);assert.match(dailyGridSource,/--watch-poster-shift/);const css=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");assert.match(css,/\.ft-daily-watch-pair \.ft-watch-task-poster\{[^}]*aspect-ratio:16\/9/);assert.match(css,/\.ft-watch-condensed-pair \.ft-watch-task-poster\{[^}]*aspect-ratio:16\/9/);});

test("Intelligent journey layout keeps same-hour activities and journey title independently visible",async()=>{
 const {planJourneyLayers,transportMode,photoIntersectsCards,dailyHourPixels}=await import("./dailyExperienceLayout.js");
 const train={id:"train",title:"Train to Manchester",event:{},visualStart:100,visualEnd:152};
 const sleep={id:"sleep",kind:"main-sleep",visualStart:100,visualEnd:152};
 const before=JSON.stringify([train,sleep]),layout=planJourneyLayers([train,sleep]);
 assert.equal(transportMode(train),"train");assert.equal(layout.groups.length,1);assert.equal(layout.groups[0].header.width,36);assert.equal(layout.positions.sleep.left,36);assert.equal(layout.positions.sleep.width,64);assert.equal(JSON.stringify([train,sleep]),before);
 const flight={id:"flight",flight:{},visualStart:0,visualEnd:600};
 const film={id:"film",kind:"watch-task",visualStart:140,visualEnd:192};
 const long=planJourneyLayers([flight,film]);assert.equal(long.groups[0].header.width,100);assert.equal(long.groups[0].header.top,0);assert.ok(long.groups[0].header.top+long.groups[0].header.height<=film.visualStart-flight.visualStart);assert.equal(long.positions.film.width,100);
 const partial=planJourneyLayers([train,{...sleep,visualStart:90}]);assert.equal(partial.groups.length,0);assert.equal(partial.placed.length,2);assert.notEqual(partial.placed[0].lane,partial.placed[1].lane);
 assert.equal(photoIntersectsCards([{y:126}],[train],p=>p.y),true);assert.equal(photoIntersectsCards([{y:300}],[train],p=>p.y),false);
 assert.equal(dailyHourPixels(),60);assert.equal(dailyHourPixels({fontFactor:1.25,densityFactor:1}),75);assert.equal(dailyHourPixels({fontFactor:1,densityFactor:.8}),57);
});
test("Intelligent layout applies one collision-safe photo rule and retains travel and classic views",()=>{
 assert.match(dailyGridSource,/planJourneyLayers\(visualCards/);assert.doesNotMatch(dailyGridSource,/!photoConflict&&experience.groups.length===0/);assert.doesNotMatch(dailyGridSource,/aria-label="Timeline zoom"/);assert.match(dailyGridSource,/dailyHourPixels\(p.scale\)\/60/);assert.match(dailyGridSource,/expanded\|\|unfoldTravel\|\|protectSleep/);assert.match(dailyGridSource,/journeyLayout.parents.has\(c.id\)/);
});

test("Film and photo share a full journey background with a compact header",async()=>{const {planJourneyLayers}=await import("./dailyExperienceLayout.js");const train={id:"train",title:"Train to Manchester",event:{},visualStart:0,visualEnd:60},film={id:"film",kind:"watch-task",visualStart:10,visualEnd:60},photo={key:"p",y:30},extra={key:"q",y:40};const plan=planJourneyLayers([train,film],{photos:[photo,extra],photoY:p=>p.y});assert.equal(plan.groups.length,1);const g=plan.groups[0];assert.equal(g.parent.visualStart,0);assert.equal(g.parent.visualEnd,60);assert.equal(g.header.compact,true);assert.equal(g.header.top,0);assert.equal(g.slots.length,1);assert.ok(g.slots[0].left+g.slots[0].width<=plan.positions.film.left);assert.ok(g.slots[0].top>=g.header.height);assert.ok(g.slots[0].top+g.slots[0].height<=60);assert.equal(plan.photoKeys.has("p"),true);assert.equal(plan.photoKeys.has("q"),true);assert.deepEqual(g.slots[0].photos.map(p=>p.key),["p","q"]);});

test("Overview slices retain original event identity and expose overnight continuation",async()=>{const {calendarEventsOnDay,continuationLabel}=await import("./eventEditor.js");const e={id:"a",date:"2026-12-31",endDate:"2027-01-02",startTime:"22:00",endTime:"02:00",title:"Journey"},index={"2026-12-31":[e]};const a=calendarEventsOnDay(index,"2026-12-31",[e]),b=calendarEventsOnDay(index,"2027-01-01",[e]),c=calendarEventsOnDay(index,"2027-01-02",[e]);assert.equal(a.length,1);assert.equal(a[0].endTime,"24:00");assert.equal(b[0].startTime,"00:00");assert.equal(b[0].endTime,"24:00");assert.equal(c[0].endTime,"02:00");assert.equal(c[0].id,e.id);assert.equal(continuationLabel(b[0]),"↑ Journey ↓");assert.equal(e.startTime,"22:00");assert.deepEqual(calendarEventsOnDay(index,"2027-01-03",[e]),[]);});
test("Measured sleep is clipped to each civil day without counting the whole session twice",async()=>{const {sleepCalendarSlices}=await import("./calendarOverview.js");const s={start:"2026-12-28T22:30:00",end:"2026-12-29T06:30:00",state:"asleep"},a={"2026-12-29":[s]};const before=sleepCalendarSlices(a,"2026-12-28")[0],after=sleepCalendarSlices(a,"2026-12-29")[0];assert.equal(before.id,after.id);assert.equal(before.continuesTo,true);assert.equal(after.continuesFrom,true);assert.equal(before.mins,90);assert.equal(after.mins,390);assert.equal(before.end,1440);assert.equal(after.start,0);});
test("Overview wiring keeps original daily records and uses shared continuation label",()=>{assert.match(source,/eventsForDay=monthlyContentMode==="photos"\?\[\]:overviewOnDay\(k\)/);assert.match(source,/overviewEvents:Object.fromEntries\(overviewWeekDates/);assert.match(source,/events:\[\.\.\.rawEventsOnDay\(date\)/);assert.match(dailyGridSource,/className=\{"ft-daily-timed-card adaptive-event"/);});

test("Adaptive rail budget preserves activity width and avoids unnecessary side tracks",async()=>{
 const {allocateDailyColumns}=await import("./dailyAdaptiveLayout.js");
 const empty=allocateDailyColumns(360);assert.equal(empty.columns,"50px minmax(130px,1fr)");assert.equal(empty.foodCapacity,0);
 const crowded={travel:true,weather:true,photos:true,food:3,symptoms:2,people:true,location:true,evidence:true};
 for(const width of [280,320,360,393,480,760,1024]){const a=allocateDailyColumns(width,crowded);const total=Object.values(a.sizes).reduce((s,n)=>s+n,0);assert.ok(a.minActivity>=116);assert.equal(a.overflow,total+a.minActivity>width);assert.ok(a.foodCapacity>=1&&a.foodCapacity<=3);assert.equal(a.sizes.evidence,22);assert.ok(a.sizes.photo>=46);assert.ok(a.sizes.location>=28);assert.ok(a.columns.includes("minmax("+a.minActivity+"px,1fr)"));}
 const phone=allocateDailyColumns(393,crowded),tablet=allocateDailyColumns(1024,crowded);assert.ok(tablet.sizes.photo>phone.sizes.photo);assert.equal(tablet.foodCapacity,3);assert.equal(tablet.overflow,false);
 const left=allocateDailyColumns(480,{photos:true,photoLeft:true});assert.ok(left.columns.indexOf(left.sizes.photo+"px")<left.columns.indexOf("minmax"));
});
test("Photo stacks group collision rectangles without losing photos or changing their capture times",async()=>{
 const {planPhotoStacks}=await import("./dailyAdaptiveLayout.js");
 const photos=[{key:"c",y:190},{key:"a",y:35},{key:"b",y:46},{key:"d",y:280}];const original=JSON.stringify(photos),stacks=planPhotoStacks(photos,p=>p.y,{size:60,maxBottom:300});
 assert.deepEqual(stacks.map(s=>s.photos.map(p=>p.key)),[["a","b"],["c"],["d"]]);assert.equal(JSON.stringify(photos),original);assert.equal(stacks.flatMap(s=>s.photos).length,photos.length);
 for(let i=0;i<stacks.length;i++){assert.ok(stacks[i].top>=0&&stacks[i].top+stacks[i].height<=300);if(i)assert.ok(stacks[i-1].top+stacks[i-1].height+4<=stacks[i].top);}
 const atEnd=planPhotoStacks([{key:"x",y:285},{key:"y",y:299}],p=>p.y,{size:60,maxBottom:300});assert.equal(atEnd.length,1);assert.equal(atEnd[0].photos.length,2);assert.equal(atEnd[0].top,240);
});
test("Daily measured-width layout keeps time scale separate and photo stacks open individual tagging",()=>{
 const view=readFileSync(new URL("./CalendarPhotoView.jsx",import.meta.url),"utf8");assert.match(dailyGridSource,/allocateDailyColumns\(gridWidth/);assert.match(dailyGridSource,/gridTemplateColumns:columns.columns/);assert.match(dailyGridSource,/dailyHourPixels\(p.scale\)\/60/);assert.match(dailyGridSource,/scrapbookAnnotationGroups\(annotationEntries/);assert.match(view,/function CalendarPhotoStack/);assert.match(view,/photos.map\(p=><button/);assert.match(view,/<PhotoFaceTagger key=\{selected.key\}/);
});

test("Inline attendee expansion is local, reversible and leaves all rails aligned",async()=>{const {withLocalTimeStretch,eventAttendeeIds}=await import("./dailyInlineAttendees.js");const base={at:m=>m,inverse:y=>y,height:1440,span:(a,b)=>b-a};const p=withLocalTimeStretch(base,{start:780,end:840,minHeight:156});assert.equal(p.at(779),779);assert.equal(p.at(780),780);assert.equal(p.at(810),858);assert.equal(p.at(840),936);assert.equal(p.at(900),996);assert.equal(p.height,1536);for(const m of [0,779,780,810,840,900,1440])assert.ok(Math.abs(p.inverse(p.at(m))-m)<1e-8);assert.equal(withLocalTimeStretch(base,{start:100,end:250,minHeight:112}).height,1440);assert.equal(withLocalTimeStretch(base,null).height,1440);assert.deepEqual(eventAttendeeIds({peopleIds:["p","p","me","missing"]},[{id:"p",type:"friend"},{id:"me"}]),["p"]);});
test("Expanded journey has a full-width attendee header in a genuine free interval",async()=>{const {planJourneyLayers}=await import("./dailyExperienceLayout.js");const parent={id:"t",title:"Train to Manchester",event:{},visualStart:0,visualEnd:156,attendeeCount:3,attendeesExpanded:true};const film={id:"f",kind:"watch-task",visualStart:90,visualEnd:156},photo={key:"p",y:110};const g=planJourneyLayers([parent,film],{photos:[photo],photoY:p=>p.y}).groups[0];assert.equal(g.header.width,100);assert.equal(g.header.height,84);assert.ok(g.header.height<=film.visualStart);assert.ok(g.slots[0].top>=g.header.height);});
test("Daily attendee controls replace the permanent people column and retain original photo tags",()=>{assert.match(dailyGridSource,/withLocalTimeStretch\(baseProjection,stretchRange\)/);assert.match(dailyGridSource,/projection.stretch.map\(travelProjection.atElapsed\(m\)\)/);assert.doesNotMatch(dailyGridSource,/<DailyAttendeeRail/);assert.match(dailyGridSource,/\{attendees\(c.event\)\}/);const view=readFileSync(new URL("./CalendarPhotoView.jsx",import.meta.url),"utf8");assert.match(view,/PhotoAttendeeBubbles photos=\{photos\}/);});

test("Scrapbook notes share a margin without losing food, symptom or medication records",async()=>{const {allocateDailyColumns,scrapbookAnnotationGroups}=await import("./dailyAdaptiveLayout.js");const a=allocateDailyColumns(393,{photos:true,photoLeft:true,annotations:true,location:true});assert.equal(a.columns,"50px 90px minmax(141px,1fr) 32px 32px");assert.equal(a.sizes.food,undefined);assert.equal(a.sizes.symptom,undefined);const entries=[{id:"food",start:780,end:780,type:"food"},{id:"headache",start:785,end:840,type:"health"},{id:"med",start:790,end:790,type:"health"},{id:"later",start:850,end:850,type:"food"}];const before=JSON.stringify(entries),groups=scrapbookAnnotationGroups(entries,m=>m,0,1440);assert.deepEqual(groups.map(g=>g.items.map(e=>e.id)),[["food","headache","med"],["later"]]);assert.equal(groups[0].items[1].end,840);assert.equal(JSON.stringify(entries),before);assert.match(dailyGridSource,/ft-scrapbook-annotations/);assert.doesNotMatch(dailyGridSource,/<SymptomRail rows=/);assert.doesNotMatch(dailyGridSource,/className="ft-daily-food-lane"/);});

test("unified composer uses inline template menu and the same range calendar as task details",()=>{const editor=readFileSync(new URL("./EventEditor.jsx",import.meta.url),"utf8"),task=readFileSync(new URL("./TaskOrganiser.jsx",import.meta.url),"utf8"),picker=readFileSync(new URL("./ActivityMonthPicker.jsx",import.meta.url),"utf8");assert.match(editor,/aria-label="Activity templates"/);assert.match(editor,/newTemplate\)\{saveTemplate\(false\);return;\}/);assert.match(editor,/<ActivityMonthPicker/);assert.match(task,/<ActivityMonthPicker/);assert.match(picker,/data-between=\{ordered.length===2/);parse(picker,{sourceType:"module",plugins:["jsx"]});});

test("activity editor keeps colour and short name in their contextual controls and imports share its styling",()=>{const editor=readFileSync(new URL("./EventEditor.jsx",import.meta.url),"utf8"),travel=readFileSync(new URL("./TravelImport.jsx",import.meta.url),"utf8");assert.match(editor,/cx="18" cy="18" r="4.6" fill=\{colour/);assert.match(editor,/shortOpen&&<section/);assert.match(editor,/aria-label="Timing history"/);assert.doesNotMatch(editor,/<summary>Additional settings/);assert.match(dailyGridSource,/<PrivacyLockButton square/);assert.match(travel,/<ImportedActivityCard row=\{row\}/);parse(travel,{sourceType:"module",plugins:["jsx"]});});

test("long task activities can contain a photo collage without forcing a separate rail",async()=>{const {planExperiences}=await import("./dailyExperienceLayout.js");const parent={id:"tour",title:"Cu Chi Tunnels",event:{taskId:"tour"},visualStart:0,visualEnd:600},nails={id:"nails",event:{},visualStart:480,visualEnd:540},dress={id:"dress",event:{},visualStart:540,visualEnd:600};const photos=[{key:"a",y:64},{key:"b",y:67},{key:"c",y:360},{key:"d",y:363}];const g=planExperiences([parent,nails,dress],photos,p=>p.y);assert.equal(g.parents.has("tour"),true);assert.equal(g.photoKeys.size,4);assert.equal(g.groups[0].slots.length,2);assert.ok(g.groups[0].slots.every(s=>s.width>=59));assert.ok(g.groups[0].slots.every(s=>s.top>=58&&s.top+s.height<=480));});
test("photo fans use all available horizontal room before overlapping",async()=>{const {photoFanLayout}=await import("./dailyAdaptiveLayout.js");const wide=photoFanLayout(2,240,92),narrow=photoFanLayout(2,130,92);assert.equal(wide.length,2);assert.ok(wide[1].left>=wide[0].left+wide[0].size);assert.ok(narrow[1].left<narrow[0].left+narrow[0].size);assert.ok(narrow[1].left>narrow[0].left);for(const tile of photoFanLayout(4,240,92))assert.ok(tile.left+tile.size<=240&&tile.top+tile.size<=92);});

test("tight slots expose multiple real photographs and preserve original angle preferences",async()=>{const {photoFanLayout}=await import("./dailyAdaptiveLayout.js");const fan=photoFanLayout(4,85,88,{angle:0,overlap:35});assert.equal(fan.length,4);assert.ok(fan.every(t=>t.angle===0));assert.ok(fan[3].left>fan[0].left);assert.ok(fan.every(t=>t.left+t.size<=85&&t.top+t.size<=88));});
