import test from "node:test";
import assert from "node:assert/strict";
import {birthdayRing,tierProgress,profileScoreProgress,facebookContactLabel,personEvents,PROFILE_ACTIVITIES,localDateTime} from "./profileModel.js";
const day=(y,m,d)=>new Date(y,m-1,d,12);
test("birthday border resets on the birthday and wraps clockwise across December",()=>{
  const start=birthdayRing("11th Mar 1993",day(2026,3,11));
  assert.equal(start.arc,0);assert.equal(start.age,33);assert.equal(start.daysUntil,0);
  const near=birthdayRing("11th Mar 1993",day(2027,3,3));
  assert.equal(near.start,start.start);assert.ok(near.arc>.97);assert.equal(near.age,33);assert.equal(near.daysUntil,8);
  const middle=birthdayRing("11th Mar 1993",day(2026,9,11));
  assert.ok(middle.arc>.48&&middle.arc<.52);
});
test("leap day observes Feb 28 in ordinary years, with a fixed birthday marker",()=>{
  const leap=birthdayRing("29th Feb 2000",day(2024,2,29)),ordinary=birthdayRing("29th Feb 2000",day(2025,2,28));
  assert.equal(ordinary.start,leap.start);assert.equal(ordinary.arc,0);assert.equal(ordinary.age,25);
  assert.equal(birthdayRing("31st Feb",day(2026,3,3)),null);
  assert.equal(birthdayRing("",day(2026,3,3)),null);
  assert.equal(birthdayRing("11th Mar",day(2026,3,3)).age,null);
});
test("progress belongs to the current friendship tier",()=>{
  assert.equal(tierProgress(600,4),0);assert.equal(tierProgress(800,4),.5);assert.equal(tierProgress(1000,4),1);
  assert.equal(tierProgress(1000,5),1);assert.equal(tierProgress(120,2),.1);
  assert.equal(tierProgress(900,"family"),null);assert.equal(tierProgress(800,"partner"),null);
});
test("person-specific calendar shows only next two or the most recent past event",()=>{
  const entries=[{id:"b",peopleIds:["a"],date:"2026-12-07",startTime:"10:00"},{id:"x",peopleIds:["b"],date:"2026-12-04",startTime:"10:00"},{id:"past",peopleIds:["a"],date:"2026-12-01",startTime:"10:00"},{id:"c",personId:"a",date:"2026-12-05",startTime:"10:00"},{id:"d",peopleIds:["a"],date:"2026-12-09",startTime:"10:00"},{id:"cancel",peopleIds:["a"],date:"2026-12-04",cancelled:true}];
  const next=personEvents(entries,"a",day(2026,12,3));assert.deepEqual(next.preview.map(e=>e.id),["c","b"]);assert.equal(next.isPast,false);
  const past=personEvents(entries,"a",day(2026,12,10));assert.deepEqual(past.preview.map(e=>e.id),["d"]);assert.equal(past.isPast,true);
  assert.deepEqual(personEvents(entries,"unknown",day(2026,12,3)).preview,[]);
});
test("existing activity types and local time stay intact",()=>{
  assert.deepEqual(PROFILE_ACTIVITIES.map(a=>a[0]),["message","hangout","nightout","trip","gesture"]);
  assert.equal(localDateTime(new Date(2026,11,3,9,5)),"2026-12-03T09:05");
});

test("profile communication row mounts one phone book and three direct social shortcuts",async()=>{
  const {readFile}=await import("node:fs/promises");
  const app=await readFile(new URL("../App.jsx",import.meta.url),"utf8");
  const start=app.indexOf('className:"ft-profile-social"+(isFriendProfile?" ft-profile-social-four":"")');
  const end=app.indexOf("socialInputFor&&",start);
  assert.ok(start>=0&&end>start);
  const row=app.slice(start,end);
  assert.equal((row.match(/React\.createElement\(ProfilePhoneBook,/g)||[]).length,1);
  assert.ok(row.includes('key:"profile-phonebook-"+selectedNode.id'));
  assert.ok(row.includes('callButton:btn("call","Call"'));
  assert.ok(row.includes('messageButton:btn("sms","Message"'));
  for(const name of ["whatsapp","messenger","instagram"])assert.equal((row.match(new RegExp('btn\\("'+name+'"',"g"))||[]).length,1);
});
test("phone book pop-up uses local state, closes on outside interaction and does not log calls",async()=>{
  const {readFile}=await import("node:fs/promises");
  const component=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const start=component.indexOf("export function ProfilePhoneBook");
  const end=component.indexOf("const eventName=",start);
  const menu=component.slice(start,end);
  assert.ok(menu.includes('useState(false)'));
  assert.ok(menu.includes('aria-expanded={open}'));
  assert.ok(menu.includes('{open&&<div'));
  assert.ok(menu.includes('{callButton}{messageButton}'));
  assert.ok(menu.includes('removeEventListener("pointerdown"'));
  assert.ok(menu.includes('removeEventListener("keydown"'));
  assert.ok(!menu.includes("logActivity"));
  const css=await readFile(new URL("./ProfileRedesign.css",import.meta.url),"utf8");
  assert.match(css,/\.ft-profile-social-four\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css,/\.ft-profile-phonebook-pop\{[^}]*bottom:calc\(100% \+ 6px\)/);
});

test("profile bar fills for permanent relationships without changing their tier",()=>{
  assert.equal(profileScoreProgress(50,"partner"),.05);
  assert.equal(profileScoreProgress(500,"partner"),.5);
  assert.equal(profileScoreProgress(1000,"partner"),1);
  assert.equal(profileScoreProgress(800,"family"),.8);
  assert.equal(profileScoreProgress(800,4),.5);
  assert.equal(profileScoreProgress(-10,"partner"),0);
  assert.equal(profileScoreProgress(1500,"partner"),1);
  assert.equal(profileScoreProgress(NaN,"partner"),0);
});
test("contact information has one editor and portrait overlays the score bar",async()=>{
  const {readFile}=await import("node:fs/promises");
  const app=await readFile(new URL("../App.jsx",import.meta.url),"utf8");
  const src=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const css=await readFile(new URL("./ProfileRedesign.css",import.meta.url),"utf8");
  const details=src.slice(src.indexOf("export function ProfileDetails"),src.indexOf("export function ProfileActivityRibbon"));
  assert.ok(!details.includes("Contact details"));
  assert.ok(!details.includes("socialHandles"));
  assert.ok(!details.includes("onContactEdit"));
  assert.equal((app.match(/className:"ft-profile-contact-editor"/g)||[]).length,1);
  assert.ok(app.includes('title:"Contact details","aria-label":"Contact details","aria-expanded":showContactDetails},React.createElement(BookUser'));
  const bar=src.indexOf('<button className="ft-profile-score"');
  const portrait=src.indexOf('<div className="ft-profile-portrait">',bar);
  const avatar=src.indexOf('<button className="ft-profile-avatar"',portrait);
  assert.ok(bar>=0&&portrait>bar&&avatar>portrait);
  assert.match(css,/\.ft-profile-score\{[^}]*left:calc\(var\(--pp-portrait-size\) \* \.5\)/);
  assert.match(css,/\.ft-profile-portrait::before\{[^}]*inset:4\.6%/);
  assert.ok(src.includes("profileScoreProgress(node.interactionScore,level.tier,maxScore)"));
  assert.ok(src.includes("[[27,12,13,-22],[52,7,18,5],[76,16,14,22]]"));
  assert.match(css,/\.ft-profile-score\{[^}]*z-index:1/);
  assert.match(css,/\.ft-profile-portrait::before\{[^}]*z-index:2/);
  assert.match(css,/\.ft-profile-avatar\{[^}]*z-index:3/);
  assert.match(css,/\.ft-profile-ring\{[^}]*z-index:4/);
  assert.match(css,/\.ft-profile-partner-hearts\{[^}]*z-index:5/);
});

test("Facebook display label preserves the destination and uses a confirmed name when available",()=>{
  const link="https://facebook.com/share/example/";
  const node={label:"Alex",contactName:"Alex Example",socialHandles:{messenger:link}};
  assert.equal(facebookContactLabel(node),"Alex Example");
  assert.equal(node.socialHandles.messenger,link);
  assert.equal(facebookContactLabel({...node,socialHandles:{messenger:link,messengerName:"Alex Morgan",messengerNameFor:link}}),"Alex Morgan");
  assert.equal(facebookContactLabel({...node,socialHandles:{messenger:"different.account",messengerName:"Alex Morgan",messengerNameFor:link}}),"Alex Example");
  assert.equal(facebookContactLabel({socialHandles:{messenger:link}}),"Facebook profile");
  assert.equal(facebookContactLabel({label:"New Friend",socialHandles:{messenger:"123456"}}),"Facebook profile");
  assert.equal(facebookContactLabel({label:"Alex",socialHandles:{}}),"");
});
test("the original contact editor displays three new field icons and one editable Facebook name",async()=>{
  const {readFile}=await import("node:fs/promises");
  const app=await readFile(new URL("../App.jsx",import.meta.url),"utf8");
  const src=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const start=app.indexOf('className:"ft-profile-contact-editor"');
  const end=app.indexOf('selectedNode.type==="hub"&&(()=>{',start);
  assert.ok(start>=0&&end>start);
  const editor=app.slice(start,end);
  assert.equal((editor.match(/className:"ft-contact-field-icon"/g)||[]).length,3);
  for(const icon of ["Phone","Mail","MapPin"])assert.ok(editor.includes('React.createElement('+icon+',{size:14})'));
  assert.equal((editor.match(/React\.createElement\(FacebookContactRow,/g)||[]).length,1);
  assert.ok(editor.includes('messenger:destination,messengerName:destination?name:"",messengerNameFor:destination'));
  assert.ok(editor.includes('onOpen:()=>openMessage(selectedNode,"messenger")'));
  assert.ok(src.includes('Facebook account name'));
  assert.ok(src.includes('Profile link or username'));
});

test("profile glow sweep ends at the tier icon, respects reduced motion and does not change score",async()=>{
  const {readFile}=await import("node:fs/promises");
  const src=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const css=await readFile(new URL("./ProfileRedesign.css",import.meta.url),"utf8");
  assert.ok(src.includes('1:Sprout,2:Leaf,3:TreeDeciduous,4:TreePine,5:Sparkles,family:Home,partner:Heart'));
  assert.ok(!src.includes('className="ft-profile-level-label"'));
  assert.ok(src.includes('aria-label={level.label+'));
  assert.ok(src.includes('className="ft-profile-score-shine" aria-hidden="true"'));
  assert.ok(src.includes('width:progress>0?"calc(var(--pp-fill-lead) + (100% - var(--pp-fill-lead)) * "+progress+")":"0%"'));
  assert.ok(src.includes('fill="var(--pp-bg)" strokeWidth={2.5}'));
  assert.match(css,/\.ft-profile-relationship\{[^}]*background:none[^}]*border-radius:0/);
  assert.match(css,/\.ft-profile-stack\{[^}]*container-type:inline-size/);
  assert.ok(css.includes('min(43cqw,132px)'));
  assert.ok(css.includes('animation:ft-score-travel 24s linear infinite'));
  assert.ok(css.includes('animation:ft-score-arrival 24s linear infinite'));
  assert.ok(css.includes('.ft-profile-score-shine::after,.ft-profile-score-type>svg{animation:none}'));
});

test("profile icon imports exist in the installed Lucide version",async()=>{
  const {readFile}=await import("node:fs/promises");
  const src=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const lucide=await import("lucide-react");
  const match=src.match(/import\s*\{([^}]+)\}\s*from\s*"lucide-react"/);
  assert.ok(match,"Profile must have an inspectable Lucide import");
  for(const spec of match[1].split(",")){
    const name=spec.trim().split(/\s+as\s+/)[0];
    assert.ok(lucide[name]||lucide.default?.[name],name+" must be exported by the installed Lucide version");
  }
});

test("profile score rail is open, its cup is the track height and fill begins underneath the portrait",async()=>{
  const {readFile}=await import("node:fs/promises");
  const src=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const css=await readFile(new URL("./ProfileRedesign.css",import.meta.url),"utf8");
  assert.ok(src.includes('viewBox="0 0 30 23" width="30" height="23"'));
  assert.ok(src.includes('M0 .75 H10 A15 15 0 0 0 10 22.25 H0'));
  assert.match(css,/\.ft-profile-score-progress\{[^}]*inset:0 20px 0 0/);
  assert.match(css,/\.ft-profile-score-rail\{[^}]*border-right:0/);
  assert.match(css,/\.ft-profile-score-type\{[^}]*background:none[^}]*border:0/);
  assert.match(css,/\.ft-profile-score-cup\{[^}]*height:23px/);
});
test("Contact tile has ten keypad dots, larger social glyphs and unchanged tile dimensions",async()=>{
  const {readFile}=await import("node:fs/promises");
  const src=await readFile(new URL("./ProfileRedesign.jsx",import.meta.url),"utf8");
  const css=await readFile(new URL("./ProfileRedesign.css",import.meta.url),"utf8");
  const dots=src.match(/\{(\[\[5,4\].*?\]\])\.map\(\(\[x,y\]\)/);
  assert.ok(dots);
  assert.equal(JSON.parse(dots[1]).length,10);
  assert.ok(src.includes('<span>Contact</span>'));
  assert.ok(css.includes('min-height:50px'));
  assert.ok(css.includes('width:22px!important;height:22px!important'));
});
