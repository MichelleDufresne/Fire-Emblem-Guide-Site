import assert from 'node:assert/strict';
import {freshJournal,validateJournal} from '../dist/weave-journal.js';
import {freshState} from '../dist/three-houses/model.js';

const sent=[];
let input,dialog;
globalThis.window={chrome:{webview:{postMessage:message=>sent.push(structuredClone(message)),addEventListener(){}}}};
globalThis.document={
  addEventListener(){},body:{append(){}},
  createElement(tag){
    if(tag==='input')return input={click(){}};
    if(tag==='dialog')return dialog={
      setAttribute(){},querySelector(){return {after(){}}},showModal(){},remove(){},
      addEventListener(event,callback){if(event==='close')this.close=callback}
    };
    return {};
  }
};
const {WEAVE,HOUSES,readSave,chooseSave,clearProgress,backup}=await import('../dist/games.js');
globalThis.location={search:'?game='+WEAVE};
const draft=freshJournal();
draft.people.push({id:'one',list:'party',name:'Example',color:''});
const sample={journal:draft,map:{visited:['v'],completed:[],notes:{v:'Note'}}};
const fresh={journal:freshJournal(),map:null};
assert.equal(fresh.journal.people.length,0);
validateJournal(sample);
const supplyJournal = { ...draft, page: 'supplies' };
validateJournal({ journal: supplyJournal });
assert.equal(supplyJournal.page, 'supplies');
validateJournal(fresh);
backup(WEAVE,sample);
const exported=sent[0].save;
assert.deepEqual(readSave(exported,WEAVE),sample);
assert.throws(()=>readSave(exported,HOUSES),/another game/);
assert.throws(()=>readSave({...exported,version:2},WEAVE),/version/);
assert.throws(()=>readSave({...exported,payload:{}},WEAVE),/Missing/);
assert.throws(()=>validateJournal({...sample,map:{}}),/map/);
assert.throws(()=>validateJournal({...sample,journal:{...draft,lists:[]}}),/journal/);
assert.throws(()=>validateJournal({...sample,journal:{...draft,plans:[null]}}),/journal/);
assert.deepEqual(readSave(draft,WEAVE),{journal:draft});
assert.throws(()=>readSave(draft,HOUSES));

const errors=[];
const report=message=>errors.push(message);
const close=value=>{dialog.returnValue=value;dialog.close()};
async function importFile(text,choice){
  dialog=null;
  chooseSave(WEAVE,validateJournal,payload=>backup(WEAVE,payload),report);
  input.files=[{name:'test.json',text:async()=>text}];
  const pending=input.onchange();
  await Promise.resolve();
  if(choice)close(choice);
  else assert.equal(dialog,null);
  await pending;
}
await importFile('{');
await importFile(JSON.stringify({...exported,game:HOUSES}));
await importFile(JSON.stringify({...exported,payload:{journal:{}}}));
assert.equal(errors.length,3);
await importFile(JSON.stringify(exported),'cancel');
assert.equal(sent.length,1);
await importFile(JSON.stringify(exported),'confirm');
assert.deepEqual(sent[1].save.payload,sample);
const clear=()=>clearProgress(WEAVE,()=>backup(WEAVE,fresh,true),report);
let pending=clear();close('cancel');await pending;
assert.equal(sent.length,2);
pending=clear();close('confirm');await pending;
assert.equal(sent[2].type,'reset-save');
assert.equal(sent[2].save.game,WEAVE);
assert.deepEqual(sent[2].save.payload,fresh);
location.search='?game='+HOUSES;
pending=clearProgress(HOUSES,()=>backup(HOUSES,{journal:freshState()},true),report);
close('confirm');await pending;
assert.equal(sent[3].type,'reset-save');
assert.equal(sent[3].save.game,HOUSES);
assert.deepEqual(sent[3].save.payload.journal.runs[0].party,{});
assert.equal(errors.length,3);
console.log('Journal import, validation, cancellation and per-game reset passed.');
