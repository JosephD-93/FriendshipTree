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
