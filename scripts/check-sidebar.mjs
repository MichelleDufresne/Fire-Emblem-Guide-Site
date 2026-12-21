import assert from 'node:assert/strict';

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
