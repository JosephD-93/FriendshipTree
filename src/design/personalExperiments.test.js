import test from "node:test";
import assert from "node:assert/strict";
import {readExperiments,saveExperiments,makeExperiment,addExperimentNote,closeExperiment} from "./personalExperiments.js";
test("experiment observations are explicit and completion retains history",()=>{
 const storage={value:null,getItem(){return this.value},setItem(k,v){this.value=v}};
 const first=makeExperiment({question:"Does a walk help?",change:"Walk at lunch",startDay:"2026-12-15"},"exp-1");
 saveExperiments(storage,[first]);
 assert.equal(readExperiments(storage).length,1);
 const withNote=addExperimentNote(readExperiments(storage),"exp-1",{day:"2026-12-16",text:"Felt calmer"});
 assert.equal(withNote[0].notes[0].text,"Felt calmer");
 assert.equal(closeExperiment(withNote,"exp-1")[0].status,"completed");
 assert.equal(withNote[0].status,"active");
 assert.throws(()=>makeExperiment({question:"",change:"Walk"}));
});
