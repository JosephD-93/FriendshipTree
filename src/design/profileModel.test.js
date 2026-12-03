import test from "node:test";
import assert from "node:assert/strict";
import {birthdayRing,tierProgress,personEvents,PROFILE_ACTIVITIES,localDateTime} from "./profileModel.js";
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
