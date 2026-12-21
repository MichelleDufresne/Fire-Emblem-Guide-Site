import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCatalog, matchesSearch, placeOrder, questOrder, mapHighlights, itemSourceKinds } from '../dist/features/map/catalog.js';
import { fitMapPoints } from '../dist/features/map/camera.js';
import { itemDetails, placeDetails, groupedResults, placeResult } from '../dist/features/map/view.js';
import { shopOffers } from './map-sources.mjs';
import { dungeonChests } from './map-chests.mjs';

const data = JSON.parse(fs.readFileSync(new URL('../dist/map/data.json', import.meta.url)));
const catalog = createCatalog(data), store = { state: { notes: {} }, visited: new Set() };
let offers = 0, captures = 0, chests = 0;
for (const route of data.routes) {
  const index = catalog.locations.get(route.id);
  for (const pin of route.pins) {
    for (const chest of pin.chests) {
      chests++;
      assert.ok(catalog.items.has(chest.itemId));
      assert.ok(pin.items.includes(chest.itemId));
      assert.ok(index.get(chest.itemId).includes(pin), 'Fixed chest rewards must be searchable by item');
      assert.ok(itemSourceKinds(pin, chest.itemId).includes('Treasure chest'));
      assert.ok(!chest.floor || Number.isInteger(chest.floor) && chest.floor > 0);
    }
    if (pin.chests.length) {
      const markup = placeDetails(pin, catalog, store, route.id);
      assert.match(markup, /Treasure chests/);
      assert.equal((markup.match(/class="map-chest"/g) || []).length, pin.chests.length);
      if (pin.pools.length) assert.ok(markup.indexOf('Treasure chests') < markup.indexOf('Dungeon drop pool'));
    }
    for (const offer of pin.offers) {
      offers++;
      assert.ok(pin.items.includes(offer.id), 'Shop results must be searchable by item');
      assert.ok(index.get(offer.id).includes(pin));
      assert.ok(offer.price === null || offer.price >= 0);
      assert.ok(offer.stock === null || offer.stock === 'unlimited' || offer.stock >= 0);
      for (const cost of offer.costs) { assert.ok(catalog.items.has(cost.id)); assert.ok(cost.count > 0); }
    }
    for (const capture of pin.captures) {
      captures++;
      assert.ok(['kai', 'salvation'].includes(route.id), 'Capture must follow route availability');
      if (capture.quest) assert.ok(catalog.quests.has(capture.quest));
      for (const entry of capture.entries) {
        assert.ok(pin.items.includes(entry.id));
        assert.ok(index.get(entry.id).includes(pin));
        assert.ok(entry.weight >= 0);
        assert.ok(itemSourceKinds(pin, entry.id).includes('Capture'));
      }
      const markup = placeDetails(pin, catalog, store, route.id);
      assert.match(markup, /Mount capture/);
      assert.ok(!/capture (?:chance|rate)/i.test(markup), 'Unverified encounter weights must not be advertised as capture odds');
    }
  }
  for (const [id, locations] of index) {
    assert.equal(locations.length, new Set(locations.map(p => p.id)).size);
    assert.ok(locations.every(p => p.items.includes(id)));
    assert.match(itemDetails(catalog.items.get(id), catalog, route.id), /data-map-place=/);
  }
  const sorted = [...route.pins].sort(placeOrder);
  for (let i = 1; i < sorted.length; i++) assert.ok(placeOrder(sorted[i - 1], sorted[i]) <= 0);
  const markup = groupedResults(sorted, p => data.types[p.type].name, p => placeResult(p, data, false, false, false));
  assert.equal((markup.match(/class="map-result-group"/g) || []).length, new Set(sorted.map(p => p.type)).size);
}
assert.ok(offers > 2000); assert.equal(captures, 36);
assert.equal(chests, 422);
for (const route of data.routes) {
  const mine = route.pins.find(pin => pin.native === 'ニグリア鉱山');
  assert.deepEqual(mine.chests.map(chest => chest.itemId), route.id === 'salvation'
    ? ['IID_特効薬', 'IID_銀の盾', 'IID_女神の指輪', 'IID_巨人の指輪']
    : ['IID_白魔術書', 'IID_砂金', 'IID_砂金', 'IID_奇跡の宝珠']);
  const rewards = mapHighlights(route.pins, { selected: { type: 'item', id: mine.chests[3].itemId }, quests: catalog.quests });
  assert.equal(rewards.get(mine.id), 'item');
  assert.match(itemDetails(catalog.items.get(mine.chests[3].itemId), catalog, route.id), /Chest 4/);
}
const temple = catalog.routes.get('salvation').pins.find(pin => pin.native === 'バロール神殿');
assert.deepEqual(temple.chests.map(chest => chest.floor), [1, 1, 1, 2, 2, 3], 'Temple numbers describe floors, not reward quantities');
const gatedChest = (script, args, id = 'test') => ({ id, itemIds: ['IID_特効薬', 'IID_銀の盾'], conditions: [{ script, args }] });
assert.equal(dungeonChests([gatedChest('チャプター以後', ['3', '0'])], 'kai', '', catalog.items).length, 0);
assert.equal(dungeonChests([gatedChest('チャプター以前', ['2', '6'])], 'salvation', '', catalog.items).length, 0);
assert.equal(dungeonChests([gatedChest('日時前', ['1450/1/1'], 'chest:28384')], 'salvation', '', catalog.items).length, 0);
assert.equal(dungeonChests([gatedChest('日時以後', ['1454/1/1'], 'chest:28592')], 'leda', '', catalog.items).length, 0);
assert.equal(dungeonChests([gatedChest('!フラグチェック', ['拠点_カイ篇1部6章_行動制限5'])], 'dietrich', '', catalog.items).length, 0);
assert.equal(dungeonChests([gatedChest('Unknown', [])], 'leda', '', catalog.items)[0].conditional, true);
assert.match(dungeonChests([gatedChest('オブジェ実行フラグオン', ['拠点_開封_ジ・アプサラス'])], 'salvation', '', catalog.items)[0].notes[0], /Key of the Diadem/);
const cai = catalog.routes.get('kai');
const dagsion = cai.pins.find(p => p.native === '帝都ダグシオン');
assert.ok(matchesSearch(dagsion.search, 'iron sword'));
assert.ok(matchesSearch('Fortuna’s Temple', "fortuna's"));
assert.ok(matchesSearch('Aguiño', 'aguino'));
assert.ok(dagsion.offers.some(o => o.id === 'IID_鉄の剣' && o.price === 1500));
assert.ok(dagsion.offers.some(o => o.id === 'IID_鉄の剣' && o.costs.some(c => c.id === 'IID_リナリア' && c.count === 6)));
const horsePin = cai.pins.find(p => p.captures.some(c => c.entries.some(e => e.id === 'RID_馬')));
assert.notEqual(catalog.items.get('RID_馬').icon, catalog.items.get('RID_オルニウス').icon);
const mounts = mapHighlights(cai.pins, { selected: { type: 'item', id: 'RID_馬' }, quests: catalog.quests });
assert.equal(mounts.get(horsePin.id), 'item');
assert.equal(mounts.size, catalog.locations.get('kai').get('RID_馬').length);
const quest = data.quests.find(q => q.routes.includes('kai') && q.delivery.length && cai.pins.some(p => p.quests.includes(q.id)));
const highlighted = mapHighlights(cai.pins, { selected: { type: 'quest', id: quest.id }, quests: catalog.quests });
for (const pin of cai.pins.filter(p => p.quests.includes(quest.id))) assert.equal(highlighted.get(pin.id), 'quest', 'Selecting a quest highlights it without tracking first');
for (const pin of cai.pins.filter(p => !p.quests.includes(quest.id) && quest.delivery.some(id => p.items.includes(id)))) assert.equal(highlighted.get(pin.id), 'source');
const tracked = mapHighlights(cai.pins, { selected: { type: 'item', id: 'RID_馬' }, tracked: quest, quests: catalog.quests });
assert.ok([...tracked.values()].includes('quest'), 'Tracked destinations remain visible while browsing items');
const sortedQuests = [...data.quests].sort(questOrder);
assert.ok(sortedQuests.every((q, i) => !i || questOrder(sortedQuests[i - 1], q) <= 0));

for (const [width, height, panel] of [[800, 600, 300], [2400, 1400, 310], [360, 570, 260]]) {
  const points = catalog.locations.get('kai').get('RID_馬');
  const camera = fitMapPoints(points, width, height, panel);
  for (const p of points) {
    assert.ok(p.x * camera.scale + camera.x >= 0);
    assert.ok(p.x * camera.scale + camera.x <= Math.max(120, width - panel));
    assert.ok(p.y * camera.scale + camera.y >= 0 && p.y * camera.scale + camera.y <= height);
  }
}
assert.equal(fitMapPoints([], 800, 600), null);
assert.ok(Number.isFinite(fitMapPoints([horsePin], 800, 600, 300).scale));
const lookup = new Map([['剑', 'sword'], ['矿', 'ore']]);
assert.deepEqual(shopOffers('【武器店】\n・剑｜2500G；名声10起售', lookup)[0], { id: 'sword', shop: 'Weapon shop', price: 2500, stock: null, renown: 10, costs: [] });
assert.deepEqual(shopOffers('【旺达尔商会】\n・剑｜交换：矿×20；库存1', lookup)[0].costs, [{ id: 'ore', count: 20 }]);
assert.throws(() => shopOffers('【武器店】\n・未知｜300G', lookup), /Unmapped shop item/);
console.log(`Map sources: ${offers} offers, ${captures} capture records, ${chests} route-specific chests, source search, quest highlights and grouped ordering passed.`);
