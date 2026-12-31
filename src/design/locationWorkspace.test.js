import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
const source=readFileSync(new URL("./LocationManager.jsx",import.meta.url),"utf8");
const css=readFileSync(new URL("./LocationManager.css",import.meta.url),"utf8");
const ast=parse(source,{sourceType:"module",plugins:["jsx"]});
const nodes=[],parents=new Map();
function walk(node,parent){if(!node||typeof node!=="object"||typeof node.type!=="string")return;if(parent)parents.set(node,parent);if(node.type==="JSXElement")nodes.push(node);for(const val of Object.values(node)){if(Array.isArray(val))val.forEach(v=>walk(v,node));else walk(val,node)}}
walk(ast);
const tag=(n,name)=>n.openingElement.name.name===name;
const attr=(n,name)=>n.openingElement.attributes.find(a=>a.type==="JSXAttribute"&&a.name.name===name)?.value;
const byClass=cls=>nodes.find(n=>attr(n,"className")?.value===cls);
const inside=(child,parent)=>{for(let n=child;n;n=parents.get(n))if(n===parent)return true;return false};
test("tablet map panel contains only the plot; all import and tagging controls are in the side panel",()=>{
 const map=byClass("ft-location-map-pane"),side=byClass("ft-location-side-pane"),plot=nodes.find(n=>tag(n,"Plot"));
 assert.ok(map&&side&&plot);assert.ok(inside(plot,map));assert.equal(parents.get(map),parents.get(side));
 assert.ok(inside(byClass("ft-location-side-header"),side));assert.ok(inside(byClass("ft-location-row ft-place-editor-heading"),side));
 assert.ok(!inside(byClass("ft-location-side-header"),map));
});
test("map tools are collapsible and do not participate in the tablet canvas sizing",()=>{
 const tools=byClass("ft-map-tools");assert.ok(tools);assert.ok(attr(tools,"hidden"));
 for(const name of ["TownSearch","StreetRegions"])assert.ok(inside(nodes.find(n=>tag(n,name)),tools));
 assert.match(css,/\.ft-location-workspace \.ft-map-plot-workspace>\.ft-location-map:not\(\.ft-map-expanded\)\{flex:1 1 0;min-height:0;[^}]*position:relative/);
 assert.match(css,/\.ft-location-workspace \.ft-map-plot-workspace>\.ft-location-map:not\(\.ft-map-expanded\)>svg\{position:absolute;inset:0;width:100%;height:100%;max-height:none/);
 assert.match(css,/\.ft-map-plot-workspace>\.ft-map-tools\{position:absolute/);
});

test("location activity creator uses explicit palette colours and stacked fields in either window",()=>{const creator=readFileSync(new URL("./LocationActivityCreator.jsx",import.meta.url),"utf8"),detection=readFileSync(new URL("./ActivityDetection.jsx",import.meta.url),"utf8"),theme=readFileSync(new URL("./LocationActivityCreator.css",import.meta.url),"utf8");parse(creator,{sourceType:"module",plugins:["jsx"]});assert.match(creator,/style=\{locationActivityTheme\(palette\)\}/);assert.match(detection,/className="ft-location-activity-picker" style=\{locationActivityTheme\(palette\)\}/);assert.match(creator,/aria-pressed=\{kind===type\}/);assert.match(theme,/width:100%;min-width:0;max-width:100%;min-height:44px/);assert.match(theme,/background:var\(--lac-field\);color:var\(--lac-text\)/);assert.match(theme,/color:var\(--lac-on-accent\)/);});

test("Adventure editor keeps save and cancel fixed; outside clicks dismiss only outside full-screen reconstruction",()=>{
 const viewer=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8"),editor=readFileSync(new URL("./JourneyRecordEditor.jsx",import.meta.url),"utf8"),style=readFileSync(new URL("./AdventureReview.css",import.meta.url),"utf8");
 parse(viewer,{sourceType:"module",plugins:["jsx"]});parse(editor,{sourceType:"module",plugins:["jsx"]});
 const heading=viewer.indexOf('className="ft-adventure-sheet-heading"'),body=viewer.indexOf('className="ft-adventure-sheet-body"');
 assert.ok(heading>=0&&body>heading);
 const header=viewer.slice(heading,body);
 assert.match(header,/draftStatus\.dirty/);assert.match(header,/type="submit" form=\{formId\}/);
 assert.match(header,/ft-adventure-corner-cancel" onClick=\{closeEditor\}/);
 assert.match(editor,/Object\.keys\(initial\)\.some/);
 assert.match(editor,/<form id=\{formId\}/);
 assert.match(editor,/onSubmit=\{e=>\{e\.preventDefault\(\);if\(valid\)onSave\(draft\)\}\}/);
 assert.match(viewer,/onClickCapture=\{e=>\{if\(reconFull&&!mapReview\)return;if\(!sheetOpen/);
 assert.match(viewer,/e\.target\.closest\("\.ft-adventure-editor-sheet"\)/);
 assert.match(viewer,/const next=saveAdventureEdit\(edits,edit\)/);assert.match(viewer,/if\(newPlace\)writeLocations\(PLACES_KEY,\[\.\.\.priorPlaces,newPlace\]\)/);assert.match(viewer,/persistEdits\(next\)/);assert.match(editor,/Create new location/);
 assert.match(style,/\.ft-adventure-sheet-heading\{[^}]*flex-shrink:0/);
});

import {reviewState,recordSources,socialRows,validateSocialReview} from "./adventurePresentation.js";
test("Adventure distinguishes explicit confirmation from inference and evidence association",()=>{
 assert.equal(reviewState({status:"recognised"}),"inferred");assert.equal(reviewState({manualEdit:true}),"confirmed");assert.equal(reviewState({journey:true,mode:"vehicle"}),"uncertain");assert.equal(reviewState({gap:true}),"unidentified");
 assert.deepEqual(recordSources({wifiEvidence:true,points:[{}],carCoverage:10}),["gps","wifi","bluetooth"]);assert.deepEqual(recordSources({status:"recognised"}),[]);
 const viewer=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8"),component=readFileSync(new URL("./AdventureEvidence.jsx",import.meta.url),"utf8");parse(viewer,{sourceType:"module",plugins:["jsx"]});parse(component,{sourceType:"module",plugins:["jsx"]});
 assert.match(viewer,/<EvidenceGrid/);assert.match(viewer,/social=\{social.rows\}/);
 const timeline=readFileSync(new URL("./ReconstructionTimeline.jsx",import.meta.url),"utf8"),projection=readFileSync(new URL("./reconstructionTimeline.js",import.meta.url),"utf8");
 assert.match(timeline,/projection.rails\[id\]/);assert.match(timeline,/next.kind==="social"/);assert.match(timeline,/onOpen\(members\[0\]\)/);
 assert.match(projection,/markers:ordered\(entries.filter/);
});
test("social review does not invent a duration or confuse confirmed and unconfirmed calls",()=>{
 const day="2026-12-01",ts=+new Date(day+"T10:00:00"),now=ts+3600000,status={links:{a:"p"},sessions:[{id:"c",identity:"a",app:"com.whatsapp",kind:"call",start:ts,end:ts+30000}]},people=[{id:"p",label:"P"}];
 const [row]=socialRows(day,status,{},people,now);assert.equal(row.state,"uncertain");assert.equal(row.duration,null);
 assert.throws(()=>validateSocialReview({personId:"p",kind:"call",ts,duration:null},day,now));
 const d=validateSocialReview({state:"confirmed",personId:"p",kind:"call",ts,duration:5},day,now);
 assert.equal(socialRows(day,status,{c:d},people,now)[0].state,"confirmed");assert.equal(socialRows(day,null,{c:d},people,now)[0].duration,5);
 assert.equal(socialRows(day,status,{c:{state:"dismissed"}},people,now).length,0);
});

import {evidenceSourceStates} from "./adventurePresentation.js";
test("Evidence source status distinguishes keys, history and permission",()=>{
 const states=evidenceSourceStates({gps:{enabled:true,running:false,permission:true},rail:{configured:true},fit:{rows:23},wallet:{enabled:true,permission:true,connected:true},usage:{enabled:true,granted:false}},null,null,0);
 assert.equal(states.gps,"attention");assert.equal(states.rail,"configured");assert.equal(states.fit,"history");assert.equal(states.wallet,"enabled");assert.equal(states.usage,"attention");assert.equal(states.history,"empty");assert.equal(states.phone,"manual");
 for(const path of ["AdventureEvidence.jsx","WalletEvidencePanel.jsx"])parse(readFileSync(new URL("./"+path,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
 const grid=readFileSync(new URL("./AdventureEvidence.jsx",import.meta.url),"utf8");assert.match(grid,/ft-evidence-app-row/);assert.match(grid,/role="status" aria-live="polite"/);
});

import {phoneNumber,phoneSessions,socialEvidenceLabel} from "./phoneEvidence.js";
test("phone evidence uses exact unique phone matches and groups both SMS directions without message content",()=>{
 const day="2026-12-01",t=+new Date(day+"T10:00:00"),people=[{id:"p",phone:"+44 7700 900123"},{id:"q",phone:"07700900124"},{id:"r",phone:"07700900124"}];
 const rows=phoneSessions(day,{calls:[{id:"calls:1",number:"07700900123",ts:t,direction:"outgoing",durationSeconds:32},{id:"calls:2",number:"07700900124",ts:t+60000,direction:"missed",durationSeconds:0}],sms:[{id:"sms:1",number:"07700900123",ts:t,direction:"incoming"},{id:"sms:2",number:"07700900123",ts:t+60000,direction:"outgoing"},{id:"sms:3",number:"07700900123",ts:t+31*60000,direction:"incoming"}]},people,t+7200000);
 assert.equal(phoneNumber("00447700900123"),"07700900123");assert.equal(rows.length,3);
 const call=rows.find(r=>r.id==="native:calls:1"),missed=rows.find(r=>r.id==="native:calls:2"),sms=rows.find(r=>r.app==="native.sms");
 assert.equal(call.personId,"p");assert.equal(missed.personId,"");assert.equal(missed.outcome,"missed");assert.equal(sms.incomingCount,2);assert.equal(sms.outgoingCount,1);assert.equal(socialEvidenceLabel(sms),"Two-way exchange");assert.ok(!Object.hasOwn(call,"number"));
 const review=socialRows(day,{sessions:rows}, {},people,t+7200000);assert.equal(review.find(r=>r.id===call.id).duration,32/60);assert.equal(review.find(r=>r.id===call.id).estimated,false);assert.equal(review.find(r=>r.id===missed.id).duration,null);
 assert.throws(()=>validateSocialReview({personId:"p",kind:"call",ts:t,duration:0},day,t+7200000));
});

import {diagnosticInterpretation} from "./socialDiagnostic.js";
test("Social diagnostics explain uncertainty and expose limitations in Adventure and profiles",()=>{
 assert.match(diagnosticInterpretation({app:"com.whatsapp",posts:0}),/No notification/);
 assert.match(diagnosticInterpretation({app:"com.whatsapp",posts:2,selfMatches:1}),/not proof/);
 assert.match(diagnosticInterpretation({app:"com.whatsapp",posts:2,noSender:1}),/incomplete metadata/);
 assert.match(diagnosticInterpretation({app:"com.whatsapp",interrupted:true}),/disconnected/);
 const component=readFileSync(new URL("./SocialCapabilities.jsx",import.meta.url),"utf8");parse(component,{sourceType:"module",plugins:["jsx"]});
 assert.match(component,/Outgoing messages/);assert.match(component,/No text, names/);
 for(const p of ["AdventureEvidence.jsx","ConversationEvidencePanel.jsx"]){const source=readFileSync(new URL("./"+p,import.meta.url),"utf8");parse(source,{sourceType:"module",plugins:["jsx"]});assert.match(source,/<SocialCapabilities\/>/);assert.match(source,/<SocialDiagnostic\/>/)}
 const nativeSource=readFileSync(new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/SocialNotificationDiagnostic.java",import.meta.url),"utf8");
 assert.doesNotMatch(nativeSource,/getCharSequence|getString\("text"\)|getName\(|getKey\(\).*\.put\(|FileOutputStream|AtomicFile|Log\./);
 assert.match(nativeSource,/WINDOW_MS=120000L, RESULT_MS=900000L/);
});

import {mergeHistoricalSocial,historicalSessions} from "./historicalSocial.js";
import {dailyReconstruction} from "./dailyReconstruction.js";
test("Historical imports store only timestamp/direction metadata, deduplicate and remain reviewable",()=>{
 const day="2026-12-07",t=+new Date(day+"T10:00:00"),now=t+3600000,people=[{id:"p",label:"P"}],rows=[{sender:"Me",ts:t,platform:"WhatsApp",text:"private"},{sender:"Other",ts:t+60000,platform:"WhatsApp"}];
 const saved=mergeHistoricalSocial([],rows,"Me","p","WhatsApp",now);assert.equal(saved.added,2);assert.equal(mergeHistoricalSocial(saved.groups,rows,"Me","p","WhatsApp",now).added,0);assert.ok(!JSON.stringify(saved.groups).includes("Other"));assert.ok(!JSON.stringify(saved.groups).includes("private"));
 const sessions=historicalSessions(saved.groups,day,people,now),review=socialRows(day,{sessions},{},people,now);assert.equal(review[0].incomingCount,1);assert.equal(review[0].outgoingCount,1);assert.equal(review[0].state,"uncertain");
 assert.equal(historicalSessions(saved.groups,"2026-12-08",people,now).length,0);
});
test("Daily reconstruction separates observations and confirmed activities, queues uncertainty and does not sum overlapping coverage",()=>{
 const day="2026-12-07",now=+new Date("2026-12-08T12:00:00"),records=[{id:"a",start:480,end:600,status:"recognised",name:"School",manualEdit:true},{id:"b",start:590,end:650,status:"unknown",name:"Unknown"},{id:"gap",start:650,end:1440,gap:true}],events=[{id:"c",date:day,startTime:"08:00",endTime:"09:00",title:"Lesson",plannerStatus:"completed"}];
 const r=dailyReconstruction({day,records,events,now});assert.equal(r.covered,170);assert.equal(r.uncovered,1270);assert.equal(r.queue.length,2);assert.equal(r.entries.find(x=>x.id==="event:c").state,"confirmed");assert.ok(!r.queue.some(x=>x.id.includes("gap")));
 assert.equal(dailyReconstruction({day:"2026-12-09",records,now}).queue.length,0);
 for(const p of ["DailyReviewCentre.jsx","AdventureViewer.jsx","CommunicationHistoryPanel.jsx","AdventureEvidence.jsx"])parse(readFileSync(new URL("./"+p,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
});

import {adventureMapLinks,minimalMapView,arrowGeometry,minimalLabels} from "./minimalAdventureMap.js";
test("minimal Adventure map preserves visit order, return journeys and gaps without inventing routes",()=>{
 const a={id:"a",placeId:"home",start:0,end:480},b={id:"b",placeId:"work",start:505,end:900},c={id:"c",placeId:"home",start:925,end:1200};
 const markers=[{id:"home",name:"Home",lat:53.37,lng:-2.01,markerRadius:9},{id:"work",name:"Work",lat:53.32,lng:-2.14,markerRadius:6}];
 const result=adventureMapLinks([c,a,b],[a,b,c],markers,[{start:480,end:505}]);
 assert.deepEqual(result.orders,{home:[1,3],work:[2]});
 assert.deepEqual(result.links.map(x=>[x.from,x.to,x.minutes,x.supported]),[["home","work",25,true],["work","home",25,false]]);
 assert.equal(adventureMapLinks([a,b,c],[a,c],markers,[]).links.length,0);
 assert.equal(adventureMapLinks([a,{...b,ambiguous:true},c],[a,b,c],markers,[]).links.length,0);
 const v=minimalMapView(markers);assert.ok(v.span>0);assert.equal(v.lat,(53.37+53.32)/2);
 assert.ok(arrowGeometry([50,50],[250,170],18,12,1)?.arrow);assert.equal(arrowGeometry([50,50],[51,51],18,12),null);
 assert.equal(minimalLabels(markers,p=>p.id==="home"?[50,50]:[250,170]).length,2);
 const view=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.match(view,/minimal=\{simple\}/);assert.match(view,/adventureMapLinks\(edited.stays,displayStops,markers,journeys,points\)/);
});

import {routeRuns,simplifyRoute,routeGeometry} from "./minimalAdventureMap.js";
test("route detail toggles preserve GPS geometry, split gaps and offset overlapping return paths",()=>{
 const day="2026-12-10",t=+new Date(day+"T08:00:00"),point=(x,y,i)=>({lat:y,lng:x,t:t+i*60000,accuracy:10});
 const raw=[point(0,0,0),point(1,0,1),point(2,2,2),point(3,2,3),point(4,4,10),point(5,4,11)];
 assert.equal(routeRuns(raw,day,480,500).length,2);
 const p=[[0,0],[1,.1],[2,0],[2,4],[4,4]];assert.deepEqual(simplifyRoute(p,.5),[[0,0],[2,0],[2,4],[4,4]]);
 const markers=[{id:"a",lat:0,lng:0,markerRadius:4},{id:"b",lat:80,lng:100,markerRadius:4}],xy=p=>[p.lng,p.lat];
 const route=[[0,0],[30,0],[45,40],[100,80]].map(([lng,lat])=>({lat,lng}));
 const links=[{id:"out",from:"a",to:"b",runs:[route]},{id:"back",from:"b",to:"a",runs:[route.slice().reverse()]}];
 const shapes=routeGeometry(links,markers,xy,{simplified:true,metresPerPixel:10});
 assert.equal(shapes.length,2);assert.ok(shapes.every(r=>r.arrows.length===2&&r.recorded));assert.notEqual(shapes[0].pieces.find(p=>!p.dashed).path,shapes[1].pieces.find(p=>!p.dashed).path);
 const gap=routeGeometry([{id:"gap",from:"a",to:"b",runs:[]}],markers,xy)[0];assert.ok(gap.pieces.every(p=>p.dashed));assert.equal(gap.arrows.length,2);
 const view=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.match(view,/key=\{"map:"\+day\} externalSettings settingsTarget=\{mapSettingsTarget\} minimal=\{simple\} simpleRoute=\{simpleRoute\}/);
 const plot=readFileSync(new URL("./LocationManager.jsx",import.meta.url),"utf8");parse(plot,{sourceType:"module",plugins:["jsx"]});assert.match(plot,/onClick=\{toggleMap\}/);assert.match(plot,/onClick=\{toggleRoute\}/);
});

import {setSchoolAttendance,schoolAttendance,updateSchoolDay,sampleTemplates,applySchoolDays} from "./schoolDayModel.js";
import {hrvDisplay,efficiencyDisplay,heartRefreshState,roundHealthMinutes,displayPrefs} from "./healthDashboardModel.js";
test("Whole school attendance preserves edits and never confirms a future day",()=>{const day="2026-12-07",t=sampleTemplates()[0],e=applySchoolDays([],t,[day],()=>"school").events[0],now=+new Date(day+"T16:00");assert.equal(schoolAttendance(setSchoolAttendance(e,true,+new Date(day+"T08:00"))),false);const done=setSchoolAttendance(e,true,now);assert.equal(schoolAttendance(done),true);assert.equal(schoolAttendance(updateSchoolDay(done,{...t,placeId:"p"})),true);assert.equal(schoolAttendance(setSchoolAttendance(done,false,now)),false)});
test("Personal HRV colours require history; unusual high is not automatically good",()=>{assert.equal(hrvDisplay(29,[30]).color,"#a5ada8");assert.equal(hrvDisplay(60,[27,28,29,30,31,32,33]).color,"#a5ada8");assert.equal(hrvDisplay(10,[27,28,29,30,31,32,33]).color,"#df716b");assert.equal(efficiencyDisplay(null).color,"#a5ada8");assert.equal(roundHealthMinutes(478),480);assert.equal(roundHealthMinutes(4,15),0);assert.equal(heartRefreshState({connected:false,hasData:true}),"stale");assert.equal(displayPrefs({getItem:()=>JSON.stringify({visible:{cycles:true}})}).visible.cycles,false);for(const p of ["SchoolDayTemplates.jsx","HealthDashboard.jsx","DailyActivityGrid.jsx"])parse(readFileSync(new URL("./"+p,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]})});

import {readBusinessLinks,updateBusinessLinks,BUSINESS_LINK_KEY} from "./phoneEvidence.js";
import {socialDisplayName} from "./adventurePresentation.js";
import {roundedRoutePath,visibleAdventureMarkers} from "./minimalAdventureMap.js";
test("business and purpose-only calls are reviewable without a personal profile",()=>{const day="2026-12-07",ts=+new Date(day+"T10:00"),now=ts+600000,number="07700900123",links=updateBusinessLinks({},number,"Solar installer",true);assert.equal(readBusinessLinks({getItem:k=>k===BUSINESS_LINK_KEY?JSON.stringify(links):null})[number],"Solar installer");const sessions=phoneSessions(day,{calls:[{id:"calls:1",number,ts,direction:"outgoing",durationSeconds:60}]},[],now,links);const row=socialRows(day,{sessions},{},[],now)[0];assert.equal(row.recipientType,"business");assert.notEqual(row.state,"confirmed");const d=validateSocialReview({state:"confirmed",recipientType:"business",businessName:"Solar installer",purpose:"Quote",kind:"call",ts,duration:1},day,now);const saved=socialRows(day,{sessions},{[row.id]:d},[],now)[0];assert.equal(saved.state,"confirmed");assert.equal(saved.personId,"");assert.equal(socialDisplayName(saved),"Solar installer · Quote");assert.equal(validateSocialReview({recipientType:"other",purpose:"Appointment",kind:"call",ts,duration:1},day,now).personId,"");assert.throws(()=>validateSocialReview({recipientType:"other",kind:"call",ts,duration:1},day,now));assert.deepEqual(updateBusinessLinks(links,number,"",false),{});const person=phoneSessions(day,{calls:[{id:"calls:1",number,ts,direction:"outgoing",durationSeconds:60}]},[{id:"p",phone:number}],now,links)[0];assert.equal(person.businessSuggestion,"");});
test("simplified route rounds corners without altering endpoints and hides only overlapping unknown markers",()=>{const p=roundedRoutePath([[0,0],[10,0],[10,10]]);assert.match(p,/^M0,0 L/);assert.match(p,/Q10,0/);assert.match(p,/L10,10$/);const markers=[{id:"known",status:"recognised",lat:0,lng:0},{id:"near",status:"unknown",lat:0,lng:1},{id:"shop",status:"recognised",lat:0,lng:2},{id:"far",status:"unknown",lat:100,lng:100}];assert.deepEqual(visibleAdventureMarkers(markers,p=>[p.lng,p.lat]).map(p=>p.id),["known","shop","far"]);for(const p of ["AdventureEvidence.jsx","AdventureViewer.jsx","LocationManager.jsx","DailyActivityGrid.jsx","StreetRegions.jsx"])parse(readFileSync(new URL("./"+p,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});});

import {createAdventureOwner} from "./adventureViewOwner.js";
test("Adventure owns one portal across calendar entry points and old cleanup cannot close the new view",()=>{const owner=createAdventureOwner(),seen=[];owner.subscribe(()=>seen.push(owner.snapshot()));let closed=0;owner.claim("toolbar",()=>closed++);owner.claim("journey",()=>{});assert.equal(closed,1);assert.equal(owner.snapshot(),"journey");owner.release("toolbar");assert.equal(owner.snapshot(),"journey");owner.release("journey");assert.equal(owner.snapshot(),null);assert.deepEqual(seen,["toolbar","journey",null]);const view=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.equal((view.match(/<Plot\b/g)||[]).length,1);assert.match(view,/owner===id\?<AdventureViewerContent/);parse(view,{sourceType:"module",plugins:["jsx"]});});

import {readRouteStyle,nextRouteStyle} from "./minimalAdventureMap.js";
test("Adventure map and review have distinct keys and map remains mounted",()=>{const view=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8");assert.ok(view.includes('<Plot key={"map:"+day}'));assert.ok(view.includes('<DailyReviewCentre key={"review:"+day}'));assert.equal(readRouteStyle({getItem:()=>null}),"cartoon");assert.equal(nextRouteStyle("cartoon"),"detailed");assert.equal(nextRouteStyle("detailed"),"smoothed");assert.equal(nextRouteStyle("smoothed"),"cartoon");});
test("three route styles retain GPS gaps",()=>{const markers=[{id:"a",lat:0,lng:0},{id:"b",lat:0,lng:100}],xy=p=>[p.lng,p.lat],links=[{id:"j",from:"a",to:"b",runs:[[{lat:0,lng:0},{lat:8,lng:20},{lat:20,lng:40}],[{lat:15,lng:55},{lat:0,lng:100}]]}];const shapes=["detailed","smoothed","cartoon"].map(style=>routeGeometry(links,markers,xy,{style})[0]);for(const s of shapes){assert.ok(s.pieces.some(p=>p.dashed));assert.ok(s.pieces.some(p=>!p.dashed));assert.ok(s.arrows.length>0);}assert.notDeepEqual(shapes[0].pieces,shapes[2].pieces);});

test("long-press selection survives duplicate Android click and context menu events",()=>{
 const viewer=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8"),editor=readFileSync(new URL("./JourneyRecordEditor.jsx",import.meta.url),"utf8");
 assert.match(viewer,/if\(old\[0\]\?\.id===row\.id\)return old/);
 assert.match(viewer,/if\(suppressed\?\.id===row\.id\)return/);
 assert.match(viewer,/if\(suppressClick\.current\?\.id===m\.id\)return/);
 assert.match(editor,/Unmerge \/ restore original records/);
 assert.match(editor,/Confirm split/);
});

test("Journey Tidier uses one corner confirmation control and closes saved social interactions",()=>{
 const viewer=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8"),editor=readFileSync(new URL("./JourneyRecordEditor.jsx",import.meta.url),"utf8"),social=readFileSync(new URL("./AdventureEvidence.jsx",import.meta.url),"utf8");
 assert.match(viewer,/selectedRow&&draftStatus\?\.key===editorKey&&<button type="submit"/);
 assert.match(viewer,/!draftStatus\.dirty&&reviewState\(selectedRow\)==="confirmed"/);
 assert.doesNotMatch(editor,/className="ft-adventure-confirm-current"/);
 assert.match(social,/setConfirmed\(true\);onClose\(\)/);
 for(const source of [viewer,editor,social])parse(source,{sourceType:"module",plugins:["jsx"]});
});
test("travel and internal movement use the theme foreground while uncertain stops stay green",()=>{
 const css=readFileSync(new URL("./AdventureReview.css",import.meta.url),"utf8"),daily=readFileSync(new URL("./DailyActivityGrid.css",import.meta.url),"utf8");
 assert.match(css,/\[data-state=journey\]\[data-confirmation=confirmed\] \.ft-adventure-zone-bar\{background:transparent;border:0;color:var\(--lac-text\)/);
 assert.match(css,/\.ft-adventure-internal-movement\{[^}]*left:calc\(100% - 2\.4px\)[^}]*background:var\(--lac-text\)/);
 assert.match(css,/border:2px dashed #648577/);
 assert.match(css,/\[data-state=gap\] \.ft-adventure-zone-bar\{background:transparent;border:1px dotted/);
 assert.match(daily,/\.ft-daily-internal-movement\{[^}]*background:var\(--location-travel\)/);
});

test("Journey Tidier and transport picker share the daily journey glyphs",()=>{const viewer=readFileSync(new URL("./AdventureViewer.jsx",import.meta.url),"utf8"),editor=readFileSync(new URL("./JourneyRecordEditor.jsx",import.meta.url),"utf8");assert.match(viewer,/<JourneyArrow mode=\{m.mode\} provider=\{m.provider\}\/>/);assert.match(editor,/<JourneyModeIcon mode=\{mode\} size=\{22\}\/>/);assert.doesNotMatch(viewer,/React\.createElement\(journeyIcon/);});

test("full-screen reconstruction keeps original editor and independent scrolling",()=>{
 const read=p=>readFileSync(new URL("./"+p,import.meta.url),"utf8"),viewer=read("AdventureViewer.jsx"),centre=read("DailyReviewCentre.jsx"),timeline=read("ReconstructionTimeline.jsx"),style=read("DailyReviewCentre.css");
 for(const jsx of [viewer,centre,timeline,read("JourneyRecordEditor.jsx")])parse(jsx,{sourceType:"module",plugins:["jsx"]});
 assert.ok(viewer.includes("fullScreen={reconFull}"));
 assert.ok(viewer.includes("if(!activeId||!sheetOpen||reconFull)return"));
 assert.ok(timeline.includes("onOpen(members[0])"));assert.ok(timeline.includes("renderCompactRecord(records.find(r=>r.id===m.id)||m)"));
 assert.ok(timeline.includes('track(columns.locations'));assert.ok(timeline.includes('track(columns.journeys'));assert.doesNotMatch(timeline,/!fullScreen&&<div className="ft-recon-track ft-recon-place"/);
 assert.ok(style.includes(".full-screen .ft-recon-scroll{flex:1;min-height:0;max-height:none"));
});
