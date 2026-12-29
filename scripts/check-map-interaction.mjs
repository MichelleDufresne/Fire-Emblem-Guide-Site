import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

const data = JSON.parse(fs.readFileSync(new URL('../dist/map/data.json', import.meta.url)));
const camera = { x: -322, y: 87, scale: 1.8 };
const probe = globalThis.mapCanvasProbe = {
  maps: [], updates: [],
  setMap(...args) { this.maps.push(args); this.position = args[3] || camera; },
  camera() { return { ...this.position }; },
  restoreCamera(saved) { this.position = { ...saved }; },
  move(position) { this.position = position; this.onCamera(this.camera()); },
  update(...args) { this.updates.push(args); },
  focus() { assert.fail('Selection must not move the camera'); },
  focusMany() { assert.fail('Selection must not fit the camera'); },
  locate(pin) { this.located = pin.id; },
  fitSources() { this.fitted = true; },
  zoom() {}, fit() {}, native() {}, destroy() {}
};
const hook = registerHooks({ load(url, context, next) {
  if (url.endsWith('/features/map/canvas.js')) return { format: 'module', shortCircuit: true,
    source: 'export const createMapCanvas = (stage, types, select, onCamera) => Object.assign(globalThis.mapCanvasProbe, { select, onCamera });' };
  return next(url, context);
} });
const saved = new Map([['emblem-map-v1', JSON.stringify({ route: 'kai', view: 'world', camera: { kai: camera }, licenseItem: data.licenses.items[0], licenseChapters: { [`leda:${data.licenses.items[0]}`]: '4' } })]]);
globalThis.localStorage = { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value) };
globalThis.fetch = async () => ({ json: async () => structuredClone(data) });
globalThis.window = { addEventListener() {}, removeEventListener() {} };
function element() {
  const children = new Map();
  return { isConnected: true, hidden: false, checked: false, scrollTop: 0, innerHTML: '', textContent: '',
    classList: { toggle() {} }, setAttribute() {}, focus() {},
    querySelector(selector) { if (!children.has(selector)) children.set(selector, element()); return children.get(selector); },
    querySelectorAll: () => [], insertAdjacentHTML(_, html) { this.innerHTML += html; }
  };
}
const { mountMap } = await import('../dist/features/map/index.js');
const root = element(), cleanup = await mountMap(root);
const click = dataset => root.onclick({ target: { closest: () => ({ dataset }) } });
const state = () => JSON.parse(saved.get('emblem-map-v1'));
const mine = data.routes[0].pins.find(pin => pin.name === 'Niraga Mine');
click({ mapPlace: mine.id });
assert.equal(probe.updates.at(-1)[1], mine.id);
assert.match(root.querySelector('.map-details').innerHTML, /Treasure chests/);
click({ mapItem: mine.chests[3].itemId });
assert.equal(probe.updates.at(-1)[3].get(mine.id), 'item');
click({ mapItem: 'RID_黒馬' });
assert.match(root.querySelector('.map-details').innerHTML, /Black Horse/);
assert.match(root.querySelector('.map-details').innerHTML, /Bond 1/);
const mountUpdates = probe.updates.length;
root.querySelector('.map-details').scrollTop = 125;
click({ mapMountBond: '4' });
assert.match(root.querySelector('.map-details').innerHTML, /Bond 5/);
assert.match(root.querySelector('.map-details').innerHTML, /\+10%/);
assert.equal(root.querySelector('.map-details').scrollTop, 125);
assert.equal(probe.updates.length, mountUpdates, 'Bond selection only updates mount details');
click({ mapTab: 'items' });
click({ mapCategory: 'Mounts' });
assert.equal(root.querySelector('.map-mount-filters').hidden, false);
root.querySelector('#map-mount-type').onchange({ target: { value: 'Horse' } });
root.querySelector('#map-mount-rarity').onchange({ target: { value: 'rare' } });
assert.equal(root.querySelector('#map-count').textContent, '3 items');
assert.match(root.querySelector('.map-results').innerHTML, /Black Horse/);
assert.doesNotMatch(root.querySelector('.map-results').innerHTML, /White Ornius|Wild Horse/);
click({ mapTab: 'places' });
assert.equal(root.querySelector('.map-mount-filters').hidden, true);
const quest = data.quests.find(q => q.routes.includes('kai') && data.routes[0].pins.some(pin => pin.quests.includes(q.id)));
click({ mapQuest: quest.id });
assert.ok([...probe.updates.at(-1)[3].values()].includes('quest'));
click({ mapTrack: quest.id });
click({ mapPlace: data.city.pins[0].id });
assert.match(root.querySelector('.map-details').innerHTML, /Arena Square/);
click({ mapQuest: data.quests.find(q => !q.routes.includes('kai')).id });
assert.equal(probe.maps.length, 1, 'Places, items and cross-map/route quest links must not switch maps');
assert.equal(state().route, 'kai'); assert.equal(state().view, 'world');
assert.deepEqual(state().camera.kai, camera);
click({ mapView: 'capital' });
assert.equal(probe.maps.length, 2, 'The explicit map switch remains available');
click({ mapItem: mine.chests[3].itemId });
click({ mapPlace: mine.id });
assert.equal(probe.maps.length, 2, 'World item and location links must not leave the capital automatically');
assert.equal(state().view, 'capital');
click({ mapRoute: 'salvation' });
assert.equal(state().route, 'salvation');
click({ mapRoute: 'leda', mapView: 'world' });
const mapsBeforePurchases = probe.maps.length;
click({ mapTab: 'licenses' });
assert.equal(root.querySelector('.map-license-filters').hidden, false);
assert.match(root.querySelector('.map-license-filters').innerHTML, /Earliest · 4/);
assert.equal(probe.updates.at(-1)[3].size, 11, 'Migrate the old single-grade default to all grades and all recorded chapters');
assert.equal(state().licenseItem, 'all');
assert.equal(state().licenseModeVersion, 2);
assert.match(root.querySelector('.map-tracker').innerHTML, /All three licenses/);
assert.match(root.querySelector('.map-license-filters').innerHTML, /value="all" selected>All recorded locations/);
const purchaseChange = (id, value) => root.onchange({ target: { id, value } });
purchaseChange('map-license-type', data.licenses.items[2]);
assert.equal(probe.updates.at(-1)[3].size, 1);
assert.match(root.querySelector('.map-results').innerHTML, /Megaira/);
assert.match(root.querySelector('.map-license-filters').innerHTML, /Earliest · 9/);
const megaira = data.routes.find(route => route.id === 'leda').pins.find(pin => pin.name === 'Megaira');
click({mapLicensePlace: megaira.id});
assert.equal(probe.updates.at(-1)[1], megaira.id);
assert.match(root.querySelector('.map-details').innerHTML, /Advanced License/);
assert.match(root.querySelector('.map-details').innerHTML, /3,000 G/);
for (const name of ['Beginner License', 'Specialty License', 'Advanced License']) assert.ok(root.querySelector('.map-details').innerHTML.includes(name));
purchaseChange('map-license-chapter', '8');
assert.equal(probe.updates.at(-1)[3].size, 0);
assert.equal(root.querySelector('.map-details').hidden, true);
click({mapLicenseEarliest: ''});
assert.equal(probe.updates.at(-1)[3].size, 1);
purchaseChange('map-license-type', data.licenses.items[0]);
assert.equal(probe.updates.at(-1)[3].size, 2);
click({mapLicenseChapter: '9'});
assert.ok(probe.updates.at(-1)[3].has('leda-guide-orens'));
assert.equal(state().licenseChapters[`leda:${data.licenses.items[0]}`], '9');
purchaseChange('map-license-type', 'all');
assert.equal(probe.updates.at(-1)[3].size, 11);
assert.deepEqual(probe.updates.at(-1)[4].get(megaira.id).map(badge => badge.code), ['I', 'II', 'III']);
probe.select(megaira);
assert.match(root.querySelector('.map-details').innerHTML, /LICENSE PURCHASE/);
assert.match(root.querySelector('.map-details').innerHTML, /Advanced License/);
const dagsion = data.routes.find(route => route.id === 'leda').pins.find(pin => pin.name === 'Dagsion');
probe.select(dagsion);
assert.match(root.querySelector('.map-details').innerHTML, /Sale details not verified/);
purchaseChange('map-license-chapter', '4');
assert.equal(probe.updates.at(-1)[3].size, 2);
assert.ok([...probe.updates.at(-1)[4].values()].every(grades => grades.map(grade => grade.code).join(',') === 'I,II'));
click({ mapLicenseAll: '' });
assert.equal(probe.updates.at(-1)[3].size, 11);
click({ mapTab: 'places' });
assert.equal(probe.updates.at(-1)[4].size, 0, 'License badges must be cleared outside license mode');
assert.equal(probe.maps.length, mapsBeforePurchases, 'License grades, chapters and sellers must not move or replace the map');
click({mapRoute:'dietrich'});
click({mapTab:'licenses'});
assert.equal(probe.updates.at(-1)[4].size,11);
assert.match(root.querySelector('.map-results').innerHTML,/Alecto/);
assert.match(root.querySelector('.map-results').innerHTML,/Orens/);
purchaseChange('map-license-chapter','6');
const capitalId=data.routes.find(r=>r.id==='dietrich').pins.find(p=>p.name==='Dagsion').id;
assert.deepEqual(probe.updates.at(-1)[4].get(capitalId).map(b=>b.code),['I','II']);
click({mapLicensePlace:capitalId});
assert.match(root.querySelector('.map-details').innerHTML,/Ch. 10\+/);
click({mapRoute:'leda'});
assert.equal(state().licenseChapters['dietrich:all'],'6');
assert.equal(state().licenseChapters['leda:all'],'all');
click({mapView:'capital'});
click({mapTab:'supplies'});
assert.equal(state().route,'theodora');
assert.equal(state().view,'world');
const countText = () => root.querySelector('#map-count').textContent;
assert.equal(countText(), '14 requests');
const supplyQuest = data.quests.find(q => q.name === 'Send Supplies: White Trout');
click({mapQuest:supplyQuest.id});
assert.equal(probe.updates.at(-1)[3].size,9);
assert.equal(probe.located, undefined);
const lake = data.routes.find(r=>r.id==='theodora').pins.find(p=>p.name==='Zorto Lake');
click({mapLocate:lake.id});
assert.equal(probe.located,lake.id);
click({mapFitSources:''});
assert.ok(probe.fitted);
click({mapPlace:lake.id});
assert.match(root.querySelector('.map-details').innerHTML, /data-map-back/);
click({mapBack:''});
assert.match(root.querySelector('.map-details').innerHTML, /Send Supplies: White Trout/);
click({mapTrack:supplyQuest.id});
click({mapClose:''});
assert.equal(probe.updates.at(-1)[3].size,9,'Tracked supplies must retain sources after closing the details');
click({mapTrack:supplyQuest.id});
click({mapQuest:supplyQuest.id});
click({mapComplete:'quest:'+supplyQuest.id});
assert.match(root.querySelector('.map-supply-summary').innerHTML, /1\/14/);
const incomplete = root.querySelector('#map-unfinished');
incomplete.checked = true; incomplete.onchange();
assert.equal(countText(),'13 requests');
const start = root.querySelector('#map-supply-chapter');
start.value = '5'; root.onchange({target:start});
assert.equal(countText(),'1 request');
click({mapTab:'materials'});
assert.equal(countText(),'146 materials');
const source = root.querySelector('#map-material-source');
source.value = 'Trade'; root.onchange({target:source});
const stone = data.items.find(i=>i.name==='Sea-Star Stone');
click({mapItem:stone.id});
assert.equal(probe.updates.at(-1)[3].size,1);
assert.match(root.querySelector('.map-details').innerHTML, /Zeet Lake/);
assert.doesNotMatch(root.querySelector('.map-details').innerHTML, /Underwater Cave/);
click({mapTab:'supplies'});
click({mapRoute:'kai'});
assert.equal(state().tab,'materials');
assert.equal(state().route,'kai');
cleanup();
const remounted = element(), cleanupAgain = await mountMap(remounted);
assert.equal(state().licenseItem, 'all');
remounted.onchange({ target: { id: 'map-license-type', value: data.licenses.items[1] } });
cleanupAgain();
const cleanupThird = await mountMap(element());
assert.equal(state().licenseItem, data.licenses.items[1], 'After the one-time migration, preserve an explicitly chosen grade');
cleanupThird();

// Exercise fresh DOM trees on each visit. Only the store and map catalog survive.
async function visit(destination) {
  const page = element(), leave = await mountMap(page, destination);
  const get = selector => page.querySelector(selector);
  return {
    get, leave,
    click: dataset => page.onclick({ target: { closest: () => ({ dataset }) } }),
    search(value) {
      const target = get('#map-search');
      target.value = value;
      target.oninput({ target });
    },
    filter(selector, value) {
      const target = get(selector);
      target.value = value;
      page.onchange({ target });
    }
  };
}
const trout = data.items.find(item => item.name === 'Golden Trout');
const gate = data.routes.find(route => route.id === 'salvation').pins.find(pin => pin.name === 'Niiza Gate');
function checkAtlas(page) {
  assert.deepEqual(probe.maps.at(-1).slice(0, 2), ['salvation', 'world']);
  assert.equal(page.get('#map-search').value, 'fish');
  assert.equal(page.get('#map-material-source').value, 'Fishing');
  assert.equal(page.get('#map-material-category').value, 'Ingredients');
  assert.match(page.get('.map-results').innerHTML, /Golden Trout/);
  assert.doesNotMatch(page.get('.map-results').innerHTML, /Washed-Up Crate/);
  assert.equal(page.get('.map-details').hidden, false);
  assert.match(page.get('.map-details').innerHTML, /Golden Trout/);
  assert.equal(probe.updates.at(-1)[1], gate.id, 'Restore the located marker');
  assert.equal(probe.updates.at(-1)[3].get(gate.id), 'item');
  assert.equal(page.get('.map-results').scrollTop, 215);
  assert.equal(page.get('.map-details').scrollTop, 84);
}
const atlas = await visit();
atlas.click({ mapRoute: 'salvation', mapView: 'world' });
atlas.click({ mapTab: 'materials' });
atlas.search('fish');
atlas.filter('#map-material-source', 'Fishing');
atlas.filter('#map-material-category', 'Ingredients');
atlas.click({ mapItem: trout.id });
atlas.click({ mapLocate: gate.id });
assert.equal(probe.located, gate.id);
probe.move(camera);
atlas.get('.map-results').scrollTop = 215;
atlas.get('.map-details').scrollTop = 84;
atlas.click({ mapTab: 'places' });
probe.move({ x: 170, y: 80, scale: .7 });
atlas.search('Fort');
atlas.click({ mapTab: 'materials' });
assert.deepEqual(probe.camera(), camera, 'Each tab preserves the camera it was using');
checkAtlas(atlas);
atlas.leave();
const reopened = await visit();
checkAtlas(reopened);
assert.deepEqual(probe.maps.at(-1)[3], camera, 'Restore the saved Atlas camera');
reopened.leave();

const melara = data.quests.find(q => q.name === 'Send Supplies: Melara');
const supplies = await visit({ supplies: true });
assert.deepEqual(probe.maps.at(-1).slice(0, 2), ['theodora', 'world']);
assert.equal(supplies.get('.map-routes').hidden, true);
assert.match(supplies.get('.map-details').innerHTML, /Send Supplies: Caltrop Flowers/);
assert.match(supplies.get('.map-supply-summary').innerHTML, /1\/14/, 'Share previous Atlas completions');
supplies.search('Melara');
supplies.filter('#map-supply-chapter', '6');
assert.equal(supplies.get('#map-count').textContent, '1 request');
supplies.click({ mapQuest: melara.id });
supplies.click({ mapTrack: melara.id });
supplies.click({ mapComplete: 'quest:' + melara.id });
supplies.get('.map-details').scrollTop = 62;
const suppliesCamera = { x: 22, y: -975, scale: 2.3 };
probe.move(suppliesCamera);
supplies.leave();
const tasks = await visit({ supplies: true });
assert.deepEqual(probe.maps.at(-1).slice(0, 2), ['theodora', 'world']);
assert.deepEqual(probe.maps.at(-1)[3], suppliesCamera);
assert.equal(tasks.get('#map-search').value, 'Melara');
assert.equal(tasks.get('#map-supply-chapter').value, '6');
assert.equal(tasks.get('#map-count').textContent, '1 request');
assert.match(tasks.get('.map-supply-summary').innerHTML, /2\/14/);
assert.equal(tasks.get('.map-details').hidden, false);
assert.match(tasks.get('.map-details').innerHTML, /Send Supplies: Melara/);
assert.match(tasks.get('.map-details').innerHTML, />Untrack</);
assert.match(tasks.get('.map-details').innerHTML, />Completed</);
assert.equal(tasks.get('.map-details').scrollTop, 62);
tasks.leave();
const returned = await visit();
checkAtlas(returned);
assert.deepEqual(probe.maps.at(-1)[3], camera, 'Supplies must not overwrite the Atlas camera');
returned.click({ mapTab: 'supplies' });
assert.match(returned.get('.map-supply-summary').innerHTML, /2\/14/, 'Atlas sees the standalone completion');
returned.leave();
const closed = await visit({supplies:true});
closed.click({mapClose:''});
closed.leave();
const closedAgain = await visit({supplies:true});
assert.equal(closedAgain.get('.map-details').hidden, true, 'A closed request must not reopen on return');
closedAgain.click({mapClearFilters:''});
assert.equal(closedAgain.get('#map-count').textContent, '14 requests');
assert.match(closedAgain.get('.map-supply-summary').innerHTML, /2\/14/);
closedAgain.search('Kothar');
closedAgain.leave();
const quickReturn = await visit({supplies:true});
assert.equal(quickReturn.get('#map-search').value, 'Kothar', 'Leaving during search debounce preserves the input');
quickReturn.leave();
const nested = await visit();
nested.click({mapRoute:'salvation'});
checkAtlas(nested);
nested.click({mapPlace:gate.id});
nested.leave();
const nestedReturn = await visit();
assert.match(nestedReturn.get('.map-details').innerHTML,/data-map-back/);
nestedReturn.click({mapBack:''});
checkAtlas(nestedReturn);
nestedReturn.leave();
hook.deregister();
console.log('Map interaction: mount filters and bond details work; place, item, quest and bond selections preserve the camera; explicit map controls still work.');
