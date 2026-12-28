import test from "node:test";
import assert from "node:assert/strict";
import {watchEntry,watchPhotos,watchTaskCards,wikidataRuntime,safeWebUrl} from "./watchJournalModel.js";
const now=+new Date("2026-12-08T20:00:00"),draft={title:"Example",kind:"film",runtime:90,log:true,day:"2026-12-07",start:"19:00",minutes:90,status:"watched"};
test("rewatches retain one title with dated viewing tiles",()=>{
 const first=watchEntry(draft,null,now),second=watchEntry({...draft,day:"2026-12-08"},first,now);
 assert.equal(first.id,second.id);assert.equal(second.sessions.length,2);
 assert.equal(watchPhotos([second],"2026-12-07").length,1);
 assert.equal(watchPhotos([second],"2026-12-07")[0].sourceType,"watch-journal");
 assert.equal(watchEntry(draft,second,now).sessions.length,2);
 assert.equal(watchPhotos([second],"2026-12-06").length,0);
});
test("series episodes preserve individual notes",()=>{
 const row=watchEntry({...draft,kind:"series",episode:"S1 E1",sessionComment:"Good"},null,now);
 assert.equal(watchPhotos([row],draft.day)[0].mediaComment,"Good");
 assert.throws(()=>watchEntry({...draft,minutes:0},null,now));
 assert.equal(safeWebUrl("javascript:alert(1)"),"");
});
test("runtime conversion uses Wikidata unit rather than assuming minutes",()=>{
 const e={claims:{P2047:[{mainsnak:{datavalue:{value:{amount:"+5400",unit:"http://www.wikidata.org/entity/Q11574"}}}}]}};
 assert.equal(wikidataRuntime(e),90);
});

test("viewing task bars use actual watched minutes, not full film length, with one linked poster",()=>{
 const item=watchEntry({...draft,runtime:120,minutes:60},null,now);
 const cards=watchTaskCards([item],draft.day,"#123456");
 assert.equal(cards.length,1);assert.equal(cards[0].start,1140);assert.equal(cards[0].end,1200);assert.equal(cards[0].completed,true);assert.equal(cards[0].dimensionId,"rest");assert.equal(cards[0].watchPoster.mediaTitle,"Example");
 assert.equal(watchTaskCards([item],"2026-12-06","#123456").length,0);
});
test("a viewing crossing midnight appears on both affected dates without creating a second session",()=>{
 const item=watchEntry({...draft,start:"23:30",minutes:90},null,now);
 const a=watchTaskCards([item],draft.day,"#123456")[0],b=watchTaskCards([item],"2026-12-08","#123456")[0];
 assert.deepEqual([a.start,a.end,b.start,b.end],[1410,1440,0,60]);assert.equal(item.sessions.length,1);
});

test("viewing bar uses compact duration, director and year without start/end labels",()=>{
 const item=watchEntry({...draft,director:"Example Director",year:"2014",minutes:83},null,now);
 const card=watchTaskCards([item],draft.day,"#123456")[0];
 assert.equal(card.detail,"Example Director · 2014");assert.equal(card.durationLabel,"(80)");
 assert.equal(card.end-card.start,83);
 assert.equal(watchTaskCards([watchEntry({...draft,minutes:85},null,now)],draft.day,"#123456")[0].durationLabel,"(90)");
 const older=watchEntry({...draft,year:"2014"},null,now);
 assert.equal(watchTaskCards([older],draft.day,"#123456")[0].detail,"2014");
});

import {watchSyncRows,validateWatchSyncRows,restoreWatchPoster} from "./watchJournalModel.js";
test("journal sync preserves metadata and excludes embedded poster bytes",()=>{const row={id:"film:x",title:"X",kind:"film",poster:"data:image/png;base64,AAAA",sessions:[{id:"a",day:"2026-01-01",start:"10:00",minutes:20}]};const [packet]=watchSyncRows([row]);assert.equal(packet.poster,"");assert.deepEqual(packet.sessions,row.sessions);assert.deepEqual(validateWatchSyncRows([packet]),[packet]);assert.equal(restoreWatchPoster(packet,row).poster,row.poster);assert.throws(()=>validateWatchSyncRows([row]));});

import {normaliseEpisodes,nextWatchEpisode,watchEpisodeSelection} from "./watchJournalModel.js";
const catalogue=normaliseEpisodes([{season:1,number:1,name:"Pilot",runtime:22},{season:1,number:2,name:"Second",runtime:23,image:"https://example.com/episode.jpg"},{season:2,number:1,name:"Return",runtime:24},{season:1,number:null,name:"Special"}]);
test("episode continuation rolls over seasons, ignores specials and recognises completion",()=>{
 assert.equal(catalogue.length,3);
 assert.equal(nextWatchEpisode(null,catalogue).episode.label,"S1 E1 · Pilot");
 const first=watchEntry({...draft,kind:"series",episodes:catalogue,episode:"S1 E2 · Second"},null,now);
 assert.equal(nextWatchEpisode(first).episode.label,"S2 E1 · Return");
 const second=watchEntry({...draft,kind:"series",episode:"S2 E1 · Return",day:"2026-12-08"},first,now);
 assert.equal(nextWatchEpisode(second).finished,true);
});
test("multi episode history, thumbnail choice and cached metadata survive sync",()=>{
 const item=watchEntry({...draft,kind:"series",episodes:catalogue,episode:"S1 E2 · Second",episodeCount:2,useEpisodeImage:true},null,now);
 assert.equal(item.sessions[0].lastEpisode,"S2 E1 · Return");
 assert.equal(item.sessions[0].episodeCount,2);
 assert.equal(watchPhotos([item],draft.day)[0].dataUrl,"https://example.com/episode.jpg");
 assert.equal(nextWatchEpisode(item).finished,true);
 assert.deepEqual(watchSyncRows([item])[0].episodes,catalogue);
 assert.equal(watchEpisodeSelection(catalogue,"S1 E2",2).length,2);
});
test("manual legacy sessions continue without a network catalogue",()=>{
 const item=watchEntry({...draft,kind:"series",episode:"S3 E7"},null,now);
 assert.equal(nextWatchEpisode(item).episode.label,"S3 E8");
});

import {editWatchSession} from "./watchJournalModel.js";
test("editing a calendar viewing preserves its identity, other sessions and title metadata",()=>{
 const first=watchEntry({...draft,poster:"https://example.com/title.jpg"},null,now);
 const two=watchEntry({...draft,day:"2026-12-08",poster:first.poster},first,now);
 const old=two.sessions[0],edited=editWatchSession(two,old.id,{day:"2026-12-08",start:"20:15",minutes:45,sessionComment:"Revised"},now);
 assert.equal(edited.sessions.length,2);
 assert.equal(edited.sessions.find(s=>s.id===old.id).start,"20:15");
 assert.equal(edited.sessions.find(s=>s.id===old.id).comment,"Revised");
 assert.equal(edited.poster,first.poster);
 assert.equal(watchTaskCards([edited],"2026-12-07","red").length,0);
 assert.equal(watchTaskCards([edited],"2026-12-08","red").length,2);
 assert.throws(()=>editWatchSession(two,old.id,{day:"2026-12-08",start:"19:00"},now));
 assert.throws(()=>editWatchSession(two,"missing",{minutes:10},now));
});
test("correcting a series episode changes progression without adding a viewing",()=>{
 const row=watchEntry({...draft,kind:"series",episodes:catalogue,episode:"S1 E1 · Pilot"},null,now);
 const changed=editWatchSession(row,row.sessions[0].id,{episode:"S1 E2 · Second",episodeCount:1,minutes:23},now);
 assert.equal(changed.sessions.length,1);
 assert.equal(changed.sessions[0].id,row.sessions[0].id);
 assert.equal(nextWatchEpisode(changed).episode.label,"S2 E1 · Return");
});

test("logging again at the original time does not overwrite a moved viewing",()=>{
 const original=watchEntry(draft,null,now);
 const moved=editWatchSession(original,original.sessions[0].id,{start:"20:30"},now);
 const logged=watchEntry(draft,moved,now);
 assert.equal(logged.sessions.length,2);
 assert.equal(new Set(logged.sessions.map(s=>s.id)).size,2);
 assert.equal(logged.sessions.find(s=>s.id===original.sessions[0].id).start,"20:30");
 assert.equal(watchEntry(draft,logged,now).sessions.length,2);
});

import {watchVisualBounds} from "./watchJournalModel.js";
test("short and long viewings reserve landscape artwork without changing logged times",()=>{const at=m=>m*52/60,episode={kind:"watch-task",start:60,end:80},film={kind:"watch-task",start:60,end:180};const a=watchVisualBounds(episode,at,0,1248),b=watchVisualBounds(film,at,0,1248);assert.ok(a.visualEnd-a.visualStart>=74.25-1e-8);assert.equal(a.posterShift,0);assert.equal(episode.end-episode.start,20);assert.equal(film.end-film.start,120);assert.ok(b.visualEnd-b.visualStart>=104-1e-8);assert.ok(watchVisualBounds({kind:"watch-task",start:0,end:20},at,0,1248).posterShift>0);assert.ok(watchVisualBounds({kind:"watch-task",start:1420,end:1440},at,0,1248).posterShift<0);assert.deepEqual(watchVisualBounds({kind:"event",start:60,end:80},at),{visualStart:at(60),visualEnd:at(80),posterShift:0});});

test("Daily fit mode keeps a short film within the exact journey interval",()=>{const at=m=>m*52/60,c={kind:"watch-task",start:60,end:110};assert.deepEqual(watchVisualBounds(c,at,0,1248,true),{visualStart:at(60),visualEnd:at(110),posterShift:0});});
