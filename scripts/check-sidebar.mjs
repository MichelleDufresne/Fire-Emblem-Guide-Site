import assert from 'node:assert/strict';
import { createSidebarState } from '../dist/features/sidebar-state.js';

// Run in a separate process so these browser stand-ins stay local to this check.
const weave='fortunes-weave', houses='three-houses';
globalThis.location={search:''};
globalThis.localStorage={getItem:key=>key==='fire-emblem-active-game'?houses:null};
globalThis.window={};
let writes=0, header='';
const scroll={
  scrollTop:340,
  set innerHTML(value){writes++;this.scrollTop=0},
  getBoundingClientRect:()=>({top:100,bottom:440})
};
const sidebar={
  classList:{remove(){}},
  set innerHTML(value){header=value},
  querySelector:()=>scroll, querySelectorAll:()=>[]
};
const switcher={dataset:{},querySelectorAll:()=>[]};
globalThis.document={
  title:'Fire Emblem: Fortune’s Weave',
  addEventListener(){}, documentElement:{classList:{toggle(){}}},
  querySelector:selector=>({'#sidebar':sidebar,'.game-switch':switcher})[selector]
};
const {activeGame,selectGame}=await import('../dist/games.js');
const {renderSidebar,revealSidebarItem}=await import('../dist/shell.js');
assert.equal(activeGame(),weave);
location.search='?game=three-houses';
assert.equal(activeGame(),houses);
selectGame(houses);
assert.equal(switcher.dataset.game,houses);
location.search='';
assert.equal(activeGame(),weave);
assert.equal(document.title,'Fire Emblem: Fortune’s Weave');

const pages=[['party','Party'],['plan','Growth plan']];
renderSidebar(pages,'party','items','tools');
assert.match(header,/portraits\/anna\.webp/);
assert.equal(scroll.scrollTop,340);
renderSidebar(pages,'plan','items','tools');
assert.equal(writes,1,'A page change must keep the original sidebar buttons');
renderSidebar(pages,'plan','reordered items','tools');
assert.equal(writes,2);
assert.equal(scroll.scrollTop,340);

function show(top,bottom){
  revealSidebarItem({getClientRects:()=>[{}],closest:()=>scroll,getBoundingClientRect:()=>({top,bottom})});
}
show(220,260);
assert.equal(scroll.scrollTop,340);
show(400,457);
assert.equal(scroll.scrollTop,360,'Reveal only the missing 17px at 85% zoom');
show(66,110);
assert.equal(scroll.scrollTop,320);
console.log('Sidebar checks passed for default game, Anna, stable navigation and scroll at 85% zoom.');

const journal={activeList:'a',lists:[{id:'a'},{id:'b'}],planGroups:[{id:'one'},{id:'two'}]};
let saved=null, changes=0;
const storage={getItem:()=>saved,setItem(key,value){changes++;saved=value}};
const reopen=()=>createSidebarState(journal,storage);
let layout=reopen();
assert.deepEqual([...layout.expandedParties],['a']);
assert.equal(layout.collapsedSections.size,0);
layout.expandedParties.clear();
for(const id of ['plans','lists','group-one','group-'])layout.collapsedSections.add(id);
layout.persist(null);
layout=reopen();
assert.equal(layout.planParty,null,'Keep the selection in the plan list');
assert.equal(layout.expandedParties.size,0,'Do not reopen the active party');
assert.deepEqual([...layout.collapsedSections],['plans','lists','group-one','group-']);
layout.persist(null);
assert.equal(changes,1,'Re-rendering an unchanged sidebar should not write again');
layout.expandedParties.add('b');
layout.collapsedSections.delete('lists');
layout.persist('b');
layout=reopen();
assert.equal(layout.planParty,'b');
assert.deepEqual([...layout.expandedParties],['b']);
assert.deepEqual([...layout.collapsedSections],['plans','group-one','group-']);
journal.planGroups.shift();
journal.lists.pop();
layout=reopen();
assert.equal(layout.planParty,'a');
assert.equal(layout.expandedParties.size,0);
assert.deepEqual([...layout.collapsedSections],['plans','group-']);
for(const value of ['{', '{"expandedParties":"bad","collapsedSections":[42]}']){
  saved=value;
  assert.deepEqual([...reopen().expandedParties],['a']);
  assert.equal(reopen().collapsedSections.size,0);
}
const blocked=createSidebarState(journal,{getItem(){throw Error()},setItem(){throw Error()}});
blocked.collapsedSections.add('lists');
blocked.persist('a');
assert.ok(blocked.collapsedSections.has('lists'));
console.log('Weave sidebar restoration passed for nested groups, closed parties, deleted IDs and unavailable preferences.');
