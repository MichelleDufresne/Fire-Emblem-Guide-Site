import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCatalog } from '../dist/features/map/catalog.js';
import { materialGuide, findMaterials, sourcePins } from '../dist/features/map/materials.js';
import { itemDetails, questDetails } from '../dist/features/map/view.js';

const data = JSON.parse(readFileSync(new URL('../dist/map/data.json', import.meta.url)));
const catalog = createCatalog(data);
const materialIds = new Set(data.items.filter(item => item.material).map(item => item.id));
assert.equal(materialIds.size, 146);

// A pin may offer more than one way to acquire an item. A repeated pool
// entry, however, must not create another location or method.
for (const { id: route } of data.routes) {
  const guide = materialGuide(catalog, route);
  assert.deepEqual(new Set(guide.keys()), materialIds);
  const locations = catalog.locations.get(route);
  for (const [id, { item, quest, sources }] of guide) {
    assert.equal(item.id, id);
    if (route !== 'theodora') assert.equal(quest, undefined);
    assert.deepEqual(new Set(sources.map(s => s.pin.id)), new Set((locations.get(id) || []).map(p => p.id)), `${route} / ${item.name}`);
    assert.equal(new Set(sources.map(s => [s.pin.id, s.kind, s.pool].join(':'))).size, sources.length, `Duplicate source for ${item.name}`);
    for (const source of sources.filter(s => s.kind === 'Gathering')) {
      const group = source.pin.groups.find(g => g.entries.some(e => e.id === id));
      const entry = group?.entries.find(e => e.id === id);
      assert.ok(entry, 'An unverified location cannot support a gathering weight');
      assert.equal(source.weight, entry.weight);
      assert.deepEqual(new Set(source.requires), new Set([...group.requires, ...entry.requires]));
    }
  }
}

const route = 'theodora';
const guide = materialGuide(catalog, route);
const find = options => findMaterials(catalog, route, options);
const names = rows => rows.map(row => row.item.name).sort();

// The bundled records currently only gate gathering groups. Exercise the
// additional per-item gate supported by the generator without editing the catalog.
const fixture = structuredClone(data);
const gated = fixture.routes.find(r => r.id === route).pins.find(p => p.name === 'Gaura Grassland');
const group = gated.groups.find(g => g.requires.length);
const entry = group.entries.find(e => materialIds.has(e.id));
entry.requires = [...group.requires, fixture.quests.find(q => q.routes.includes(route) && !group.requires.includes(q.id)).id];
const fixtureGuide = materialGuide(createCatalog(fixture), route);
const gatedSource = fixtureGuide.get(entry.id).sources.find(s => s.pin.id === gated.id);
assert.deepEqual(gatedSource.requires.toSorted(), entry.requires.toSorted(), 'Keep both gates without duplicates');

const supplyRows = find({ supplies: true });
const requirements = [
  ['Caltrop Flower', 5, 5], ['White Trout', 20, 5],
  ['Black-Sand Steel', 20, 6], ['Melara', 10, 6],
  ['Thry Fruit', 30, 7], ['Carna Bonito', 30, 7],
  ['Steelfish', 10, 8], ['Ladon Loach', 35, 8],
  ['Roca', 35, 9], ['Kothar Gar', 10, 9],
  ['Desert Millet', 35, 10], ['Venomstone', 35, 10],
  ['Lir Fish', 35, 11], ['Sea-Star Stone', 35, 11]
];
assert.deepEqual(supplyRows.map(({ item, quest }) => [item.name, quest.quantity, quest.start]).sort(), requirements.sort());
assert.equal(new Set(supplyRows.map(row => row.quest.id)).size, 14);
const store = { state: { notes: {}, tracked: null }, visited: new Set(), completed: new Set() };
const locateIds = html => new Set([...html.matchAll(/data-map-locate="([^"]+)"/g)].map(m => m[1]));
for (const { item, quest, sources } of supplyRows) {
  assert.ok(quest.routes.includes(route) && quest.delivery.includes(item.id));
  assert.ok(sources.some(s => s.kind === 'Gathering'), item.name);
  const questHtml = questDetails(quest, catalog, store, route);
  const itemHtml = itemDetails(item, catalog, route);
  assert.ok(questHtml.includes(`data-map-item="${item.id}"`));
  assert.ok(questHtml.includes(`×${quest.quantity}`));
  for (const html of [questHtml, itemHtml]) {
    assert.deepEqual(locateIds(html), new Set(sources.map(s => s.pin.id)), `Locate ${item.name}`);
    for (const id of sources.flatMap(s => s.requires || [])) assert.ok(html.includes(`data-map-quest="${id}"`));
    assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/);
  }
}

const trout = supplyRows.find(row => row.item.name === 'White Trout');
const completed = new Set([`theodora:quest:${trout.quest.id}`]);
assert.deepEqual(names(findMaterials(catalog, 'kai', { supplies: true })), []);
assert.deepEqual(names(find({ supplies: true, chapter: '5', completed })), ['Caltrop Flower']);
assert.deepEqual(names(find({ supplies: true, chapter: '11' })), ['Lir Fish', 'Sea-Star Stone']);
assert.deepEqual(names(find({ query: '白鳟' })), ['White Trout']);
assert.deepEqual(names(find({ query: 'Send Supplies: Caltrop Flowers' })), ['Caltrop Flower']);
assert.deepEqual(names(find({ query: 'fish schools’ reef', supplies: true })), ['Carna Bonito', 'Steelfish', 'White Trout']);
assert.deepEqual(names(find({ query: 'WHITE TROUT', source: 'Fishing' })), ['White Trout']);
assert.deepEqual(names(find({ query: 'White Trout', source: 'Mining' })), []);
assert.deepEqual(names(find({ category: 'Smithing' })), data.items.filter(i => i.material && i.category === 'Smithing').map(i => i.name).sort());
assert.deepEqual(names(find({ supplies: true, source: 'Mining' })), ['Black-Sand Steel', 'Sea-Star Stone', 'Venomstone']);
assert.deepEqual(names(find({ supplies: true, source: 'Shop' })), ['Desert Millet', 'Lir Fish']);
assert.deepEqual(names(find({ supplies: true, source: 'Trade' })), ['Sea-Star Stone']);
const [trade] = find({ supplies: true, source: 'Trade' });
assert.deepEqual(locateIds(questDetails(trade.quest, catalog, store, route, trade)), sourcePins([trade]));
assert.deepEqual(locateIds(itemDetails(trade.item, catalog, route, { material: trade })), sourcePins([trade]));
for (const source of ['Fishing', 'Mining', 'Harvesting', 'Gathering', 'Dungeon drop', 'Treasure chest', 'Shop', 'Trade']) {
  const rows = find({ source });
  assert.ok(rows.length > 0, source);
  assert.ok(rows.every(row => row.sources.length && row.sources.every(s => s.kind === source || s.method === source)), source);
}

const angelica = [...guide.values()].find(row => row.item.name === 'Angelica');
const garden = angelica.sources.filter(s => s.pin.name === 'Starbirth Garden');
assert.deepEqual(garden.map(s => s.kind).sort(), ['Gathering', 'Shop']);
assert.deepEqual(sourcePins(find({ query: 'Angelica Starbirth Garden' })), new Set([garden[0].pin.id]));
const cai = [...materialGuide(catalog, 'kai').values()].find(row => row.item.name === 'Sand-Boar Meat');
assert.ok(cai.sources.some(s => s.pin.name === 'Dagsion Underground' && s.kind === 'Other'));
assert.equal(find({ supplies: true }).length, 14, 'Filters must leave the original data intact');
console.log('Material checks passed for five routes, 14 supply requests, source filters and map links.');
