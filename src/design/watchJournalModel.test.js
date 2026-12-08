import test from "node:test";
import assert from "node:assert/strict";
import {watchEntry,watchPhotos,wikidataRuntime,safeWebUrl} from "./watchJournalModel.js";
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
