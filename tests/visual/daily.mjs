import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {mkdir,writeFile,readFile,access} from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const require=createRequire(path.join(process.env.FT_VISUAL_DEPS||process.cwd(),"package.json"));
const {chromium}=require("playwright");
const {PNG}=require("pngjs");
const output=path.resolve(process.env.FT_VISUAL_OUTPUT||"visual-results");
const baseline=process.env.FT_VISUAL_BASELINE;
const url="http://127.0.0.1:4177";
await mkdir(output,{recursive:true});
const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","4177","--strictPort"],{stdio:"inherit"});
let browser;
const results=[];
const scenarios=[
 {name:"phone-normal",width:393,height:852,scenario:"normal",theme:"dark",text:100,density:"balanced"},
 {name:"phone-crowded",width:393,height:852,scenario:"crowded",theme:"dark",text:100,density:"balanced"},
 {name:"small-phone-large-text",width:320,height:700,scenario:"crowded",theme:"light",text:125,density:"spacious"},
 {name:"phone-compact",width:360,height:800,scenario:"journey",theme:"dark",text:90,density:"compact"},
 {name:"tablet-portrait",width:800,height:1200,scenario:"crowded",theme:"light",text:100,density:"balanced"},
 {name:"tablet-landscape",width:1200,height:800,scenario:"crowded",theme:"dark",text:100,density:"balanced"}
];
async function ready(){for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error("Vite exited");try{if((await fetch(url+"/tests/visual/daily.html")).ok)return;}catch{}await new Promise(r=>setTimeout(r,300));}throw Error("Fixture server not ready");}
async function compare(name,file){
 if(!baseline)return {status:"capture only"};
 const reference=path.join(baseline,name+".png");await access(reference);
 const a=PNG.sync.read(await readFile(reference)),b=PNG.sync.read(await readFile(file));
 assert.equal(b.width,a.width,name+" baseline width");assert.equal(b.height,a.height,name+" baseline height");
 const diff=new PNG({width:a.width,height:a.height});let changed=0;
 for(let i=0;i<a.data.length;i+=4){let delta=0;for(let c=0;c<3;c++)delta=Math.max(delta,Math.abs(a.data[i+c]-b.data[i+c]));const different=delta>24;if(different)changed++;diff.data[i]=different?255:b.data[i]>>1;diff.data[i+1]=different?40:b.data[i+1]>>1;diff.data[i+2]=different?40:b.data[i+2]>>1;diff.data[i+3]=255;}
 const fraction=changed/(a.width*a.height);
 await writeFile(path.join(output,name+"-diff.png"),PNG.sync.write(diff));
 assert.ok(fraction<=.005,name+" changed "+(fraction*100).toFixed(2)+"% of pixels (approved baseline limit 0.5%)");
 return {status:"compared",fraction};
}
try{
 await ready();browser=await chromium.launch({headless:true});
 for(const s of scenarios){
  const context=await browser.newContext({viewport:{width:s.width,height:s.height},deviceScaleFactor:1,timezoneId:"UTC",locale:"en-GB",colorScheme:s.theme,reducedMotion:"reduce"});
  await context.route("**/*",route=>route.request().url().startsWith(url+"/")||route.request().url().startsWith("data:")?route.continue():route.abort());
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  let failure,geometry;
  try{
   await page.clock.setFixedTime(new Date("2026-11-18T12:00:00Z"));
   await page.goto(url+"/tests/visual/daily.html?"+new URLSearchParams({scenario:s.scenario,theme:s.theme,text:String(s.text),density:s.density}));
   const grid=page.locator(".intelligent-daily-grid");
   await grid.waitFor({timeout:60000});
   if(s.scenario!=="normal"){await page.locator(".ft-daily-watch-pair").waitFor();await page.locator(".ft-journey-photo .ft-cal-photo-stack").waitFor();}
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
   await grid.locator(".adaptive-event").first().waitFor();
   geometry=await grid.evaluate(el=>{
    const main=el.querySelector("main"),rect=n=>n.getBoundingClientRect(),visible=n=>{const r=rect(n);return r.width>0&&r.height>0&&getComputedStyle(n).visibility!=="hidden"};
    const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
    const issues=[],r=rect(main);
    for(const card of main.querySelectorAll(".adaptive-event")){
     const title=card.querySelector(".ft-daily-card-title");if(!title||!visible(title))continue;
     const t=rect(title),c=rect(card);
     if(t.left<c.left-2||t.right>c.right+2)issues.push("Title outside card: "+title.textContent);
     for(const label of card.querySelectorAll(".ft-daily-card-start,.ft-daily-card-end,.ft-short-duration")){
      if(visible(label)&&intersects(t,rect(label)))issues.push("Title overlaps time: "+title.textContent);
     }
    }
    for(const photo of main.querySelectorAll(".ft-journey-photo")){
     const p=rect(photo);if(p.left<r.left-2||p.right>r.right+2)issues.push("Journey photo outside activity area");
     for(const film of main.querySelectorAll(".ft-daily-watch-pair"))if(intersects(p,rect(film)))issues.push("Journey photo overlaps film");
    }
    return {width:el.clientWidth,scrollWidth:el.scrollWidth,activityWidth:r.width,columns:getComputedStyle(el).gridTemplateColumns,cards:main.querySelectorAll(".adaptive-event").length,stacks:el.querySelectorAll(".ft-cal-photo-stack").length,issues};
   });
   // Always preserve the rendered evidence before running assertions.
   await grid.screenshot({path:path.join(output,s.name+".png"),animations:"disabled",timeout:30000});
   await page.screenshot({path:path.join(output,s.name+"-viewport.png"),animations:"disabled"});
   assert.equal(errors.length,0,errors.join("; "));
   assert.ok(geometry.cards>=4,"Missing fixture activities");
   assert.ok(geometry.activityWidth>=110,"Activity column is unreadably narrow");
   assert.deepEqual(geometry.issues,[],"Overlapping or clipped activity content");
   assert.equal(await grid.locator(".ft-daily-attendee-rail").count(),0,"Permanent people column remains");
   assert.equal(await grid.locator(".ft-daily-food-lane,.ft-symptom-rail").count(),0,"Separate annotation rails remain");
   const blank=grid.locator("main");
   // Background clicks and holds must not select time or create an event.
   const blankPoint=await blank.evaluate(el=>{const x=Math.floor(el.clientWidth/2),r=el.getBoundingClientRect(),busy=[...el.querySelectorAll("[data-activity],button")].map(n=>n.getBoundingClientRect());for(let y=4;y<el.clientHeight-4;y+=6){if(!busy.some(b=>r.left+x>=b.left-2&&r.left+x<=b.right+2&&r.top+y>=b.top-2&&r.top+y<=b.bottom+2))return {x,y};}return null;});assert.ok(blankPoint,"No blank time found in fixture");
   await blank.click({position:blankPoint});
   await blank.click({position:blankPoint,delay:550});
   assert.equal(await page.getByRole("region",{name:"Create daily activity"}).count(),0);
   assert.equal(await page.getByRole("button",{name:"Add activity at selected time"}).count(),0);
   await page.getByRole("button",{name:"Add daily activity",exact:true}).click();
   await page.getByRole("region",{name:"Create daily activity"}).waitFor();
   await page.getByRole("button",{name:"Cancel activity"}).click();
   if(s.scenario==="crowded"){
    const notes=grid.locator(".ft-scrapbook-annotations");
    await notes.waitFor();
    await notes.getByRole("button",{name:/Show \d+ daily annotations/}).first().click();
    const dialog=page.getByRole("dialog",{name:"Daily annotations"});await dialog.waitFor();
    assert.equal(await dialog.getByRole("button",{name:/Fixture drink/}).count(),4);
    await dialog.getByRole("button",{name:"Close daily annotations"}).click();
    const rail=grid.locator(":scope > .ft-cal-photo-rail");if(await rail.count()){assert.ok(await rail.evaluate(el=>el.getBoundingClientRect().left)<await blank.evaluate(el=>el.getBoundingClientRect().left),"Photos moved to the right");}
   }

   const coffee=grid.locator(".adaptive-event").filter({has:page.locator(".ft-daily-card-title",{hasText:"Coffee break"})});
   const dinner=grid.locator(".adaptive-event").filter({has:page.locator(".ft-daily-card-title",{hasText:"Dinner"})});
   const metrics=async()=>({coffee:await coffee.evaluate(el=>({top:el.offsetTop,height:el.offsetHeight})),dinner:await dinner.evaluate(el=>el.offsetTop),main:await grid.locator("main").evaluate(el=>el.offsetHeight)});
   const before=await metrics();
   await coffee.locator(".ft-inline-attendee-bubbles").click();
   await coffee.locator(".ft-inline-attendee-scroll").waitFor();
   const after=await metrics();
   assert.ok(after.coffee.height>before.coffee.height+40,"Short activity did not expand");
   assert.ok(Math.abs(after.coffee.top-before.coffee.top)<=1,"Activity start shifted");
   assert.ok(Math.abs((after.dinner-before.dinner)-(after.main-before.main))<=2,"Later events did not follow shared timeline");
   assert.equal(await coffee.locator(".ft-inline-person:not(.ft-inline-add-person)").count(),3);
   await coffee.getByRole("button",{name:"Open Alex",exact:true}).click();
   assert.equal(await page.evaluate(()=>window.__ftFixtureOpenedPerson),"friend-a");
   await coffee.getByRole("button",{name:"Edit people in Coffee break"}).click();
   await page.getByRole("dialog",{name:"Edit activity people"}).waitFor();
   await page.getByRole("button",{name:"Close people picker"}).click();
   await coffee.screenshot({path:path.join(output,s.name+"-people-expanded.png"),animations:"disabled"});
   await coffee.locator(".ft-inline-attendee-collapse").click();
   assert.deepEqual(await metrics(),before,"Collapse did not restore original geometry");
   if(s.scenario!=="normal"){
    const journey=grid.locator(".ft-daily-journey-background").first();
    const trainBefore=await journey.evaluate(el=>el.offsetHeight);
    await journey.locator(".ft-inline-attendee-bubbles").click();
    await journey.locator(".ft-inline-attendee-scroll").waitFor();
    assert.ok(await journey.evaluate(el=>el.offsetHeight)>trainBefore,"Train did not expand");
    assert.equal(await journey.locator(".ft-inline-person:not(.ft-inline-add-person)").count(),3);
    const header=journey.locator(".ft-journey-heading-content");
    assert.ok(await header.evaluate(el=>el.offsetWidth)>await journey.evaluate(el=>el.offsetWidth)*.8,"Free interval did not produce full-width face row");
    await grid.screenshot({path:path.join(output,s.name+"-journey-expanded.png"),animations:"disabled"});
    await journey.locator(".ft-inline-attendee-collapse").click();
    assert.equal(await journey.evaluate(el=>el.offsetHeight),trainBefore);
   }

   if(s.scenario!=="normal"){
    const stack=page.locator(".ft-journey-photo .ft-cal-photo-stack").first();
    await stack.click();const gallery=page.getByRole("dialog",{name:"Photographs in this stack"});
    await gallery.waitFor();
    assert.equal(await gallery.locator(".ft-photo-stack-gallery button").count(),3,"Lost photos from train stack");
    await gallery.locator(".ft-photo-stack-gallery button").first().click();
    await page.getByRole("dialog",{name:"Calendar photo"}).waitFor();
    await page.getByRole("button",{name:"Close photographs"}).click();
   }
   assert.equal(errors.length,0,errors.join("; "));
   const comparison=await compare(s.name,path.join(output,s.name+".png"));
   results.push({...s,status:"passed",geometry,comparison});console.log("PASS",s.name,JSON.stringify(geometry));
  }catch(e){
   failure=e.message;results.push({...s,status:"failed",geometry,error:failure,pageErrors:errors});console.error("FAIL",s.name,failure);
   await page.screenshot({path:path.join(output,s.name+"-failure.png"),animations:"disabled",timeout:10000}).catch(()=>{});
  }finally{await context.close();}
 }
}finally{await browser?.close();server.kill();await writeFile(path.join(output,"report.json"),JSON.stringify(results,null,2));}
if(results.some(r=>r.status==="failed")||results.length!==scenarios.length)process.exitCode=1;
