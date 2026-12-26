import {parse} from "@babel/parser";
import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {reconstructionClusterLanes,reconstructionColumns,reconstructionConnectionLabel,reconstructionTimeMarks} from "./reconstructionTimeline.js";
test("only locally overlapping timeline cards share width",()=>{
 const rows=[{id:"a",start:0,end:30},{id:"b",start:60,end:100},{id:"c",start:70,end:90},{id:"d",start:120,end:150}];
 assert.deepEqual(reconstructionClusterLanes(rows,3).map(p=>[p.row.id,p.lane,p.count]),[["a",0,1],["b",0,2],["c",1,2],["d",0,1]]);
});

test("full-screen columns independently preserve locations and journeys",()=>{
 const a={id:"location",kind:"location",start:0,end:30},b={id:"journey",kind:"journey",start:20,end:60};
 assert.deepEqual(reconstructionColumns([a,b]),{locations:[a],journeys:[b]});

});
test("Wi-Fi rail shows linked place number or network name, not a signal icon",()=>{
 const row={placeId:"p",title:"Wi-Fi: Home network → 34. Home"};
 assert.equal(reconstructionConnectionLabel(row,[{id:"p",name:"34. Home"}]),"34");
 assert.equal(reconstructionConnectionLabel({title:"Wi-Fi: Café network → Cafe"},[]),"Café network");
 assert.equal(reconstructionConnectionLabel({title:"Wi-Fi: Office network → 7b Office"},[]),"7b");
});

test("major times appear on the left timeline, including the end-of-day 24 marker",()=>{
 const full=reconstructionTimeMarks(1440);
 assert.deepEqual(full.filter(m=>m.major).map(m=>m.minute),[480,720,960,1200,1440]);
 assert.deepEqual(full.at(-1),{minute:1440,major:true,terminal:true});
 assert.equal(full.find(m=>m.minute===510).major,false);
 assert.deepEqual(reconstructionTimeMarks(720).at(-1),{minute:720,major:true,terminal:true});
 assert.ok(reconstructionTimeMarks(630).every(m=>m.minute<630));
});

test("reconstruction labels use the stacked-map native sticky calculation, not scroll-frame updates",()=>{
 const read=p=>readFileSync(new URL("./"+p,import.meta.url),"utf8"),timeline=read("ReconstructionTimeline.jsx"),label=read("ReconstructionStickyLabel.jsx"),css=read("DailyReviewCentre.css");
 for(const source of [timeline,label])parse(source,{sourceType:"module",plugins:["jsx"]});
 assert.match(label,/categoryLabelStickyTop\(scroll\.clientHeight,extent\)/);
 assert.match(label,/ResizeObserver/);
 assert.doesNotMatch(timeline+label,/addEventListener\(["']scroll|--recon-mid/);
 assert.match(css,/\.ft-recon-sticky-slot\{[^}]*position:sticky/);
 assert.match(css,/\.ft-recon-evidence-bar\{overflow:clip\}/);
 assert.match(timeline,/<ReconstructionStickyLabel rotated>/);
});

test("Adventure uses one timeline and conversation imports remain in profiles",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8"),centre=read("./DailyReviewCentre.jsx"),timeline=read("./ReconstructionTimeline.jsx"),profile=read("../App.jsx"),importer=read("./CommunicationHistoryPanel.jsx");
 for(const s of [centre,timeline,importer])parse(s,{sourceType:"module",plugins:["jsx"]});
 assert.doesNotMatch(centre,/setTab\(|Grouped list|Import history|CommunicationHistoryPanel/);
 assert.match(centre,/reviewQueue=\{todo\}/);assert.match(timeline,/ft-recon-review-band/);assert.match(timeline,/stepTimelineReview\(queue,reviewCursor,direction\)/);
 assert.match(profile,/React\.createElement\(CommunicationHistoryPanel,\{key:"communication-history-"\+selectedNode.id,node:selectedNode\}/);
 assert.match(importer,/<summary>Import conversation history<\/summary>/);
});

test("one Day in order workspace switches between compact record and proportional modes",()=>{
 const read=p=>readFileSync(new URL("./"+p,import.meta.url),"utf8"),viewer=read("AdventureViewer.jsx"),centre=read("DailyReviewCentre.jsx"),timeline=read("ReconstructionTimeline.jsx"),editor=read("JourneyRecordEditor.jsx");
 for(const source of [viewer,centre,timeline,editor])parse(source,{sourceType:"module",plugins:["jsx"]});
 assert.match(viewer,/renderCompactRecord=\{renderCompactRecord\}/);assert.doesNotMatch(viewer,/className="ft-adventure-review"|className="ft-confirmation-label"/);assert.match(timeline,/Day in order view/);assert.match(timeline,/compactEvidenceOverlaps\(r,m\)/);assert.match(editor,/data-kind=\{draft.kind\}/);
});

test("Day in order shares Daily compression button and exposes activity creation from selected stays",()=>{
 const read=p=>readFileSync(new URL("./"+p,import.meta.url),"utf8"),timeline=read("ReconstructionTimeline.jsx"),viewer=read("AdventureViewer.jsx"),css=read("DailyReviewCentre.css");
 for(const s of [timeline,viewer])parse(s,{sourceType:"module",plugins:["jsx"]});
 assert.match(timeline,/<CalendarCompressionButton compressed=\{compact\}/);
 assert.doesNotMatch(timeline,/>Select records<\/button>/);
 assert.match(viewer,/\+ Activity \/ event/);assert.match(viewer,/<StopReview key=\{chosen.id\} initialManual/);
 assert.match(css,/compact-events:not\(\.full-screen\) \.ft-recon-scroll\{max-height:none/);
});

test("map and Day in order share a four-corner fullscreen control distinct from activity compression",()=>{
 const read=p=>readFileSync(new URL("./"+p,import.meta.url),"utf8"),map=read("LocationManager.jsx"),timeline=read("ReconstructionTimeline.jsx"),full=read("FullScreenButton.jsx"),layout=read("CalendarCompressionButton.jsx");
 for(const source of [map,timeline,full,layout])parse(source,{sourceType:"module",plugins:["jsx"]});
 assert.match(full,/import \{Maximize,Minimize\}/);assert.match(full,/expanded\?Minimize:Maximize/);
 assert.match(map,/<FullScreenButton expanded=\{expanded\}/);assert.doesNotMatch(map,/expanded\?"Reduce":"Expand"/);
 assert.match(timeline,/<FullScreenButton expanded=\{fullScreen\}/);assert.match(timeline,/<CalendarCompressionButton compressed=\{compact\}/);
 assert.match(layout,/<CalendarTimeLayoutIcon compact=\{!compressed\}/);assert.doesNotMatch(layout,/Maximize|Minimize/);
});

test("Adventure map settings and diagnostic export are at the bottom; review preview jumps and confirms",()=>{
 const read=p=>readFileSync(new URL("./"+p,import.meta.url),"utf8"),map=read("LocationManager.jsx"),viewer=read("AdventureViewer.jsx"),centre=read("DailyReviewCentre.jsx"),timeline=read("ReconstructionTimeline.jsx");
 for(const s of [map,viewer,centre,timeline])parse(s,{sourceType:"module",plugins:["jsx"]});
 assert.match(viewer,/<Plot key=\{"map:"\+day\} externalSettings settingsTarget=\{mapSettingsTarget\}/);
 assert.match(map,/createPortal\(<details[^>]*><summary>Map settings<\/summary>/);
 assert.ok(viewer.indexOf("ft-adventure-bottom-settings")>viewer.indexOf("<EvidenceGrid"));
 assert.ok(viewer.indexOf("ft-adventure-bottom-export")>viewer.indexOf("ft-adventure-bottom-settings"));
 assert.match(centre,/exportTarget&&createPortal\(<details/);
 assert.match(timeline,/aria-label="Confirm selected review item"/);assert.match(timeline,/onClick=\{\(\)=>jumpToReview\(focused\)\}/);assert.match(timeline,/useLayoutEffect\(\(\)=>\{if\(!highlight\)return/);
 assert.match(timeline,/eligible\(focused\)&&onConfirmRecords/);assert.match(viewer,/validateSocialReview\(\{state:"confirmed"/);
});
