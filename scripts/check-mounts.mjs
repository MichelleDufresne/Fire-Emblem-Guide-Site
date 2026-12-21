import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mounts, classes } from '../dist/data.js';
import { mountCatalog, mountRecord, mountStats, mountTypes, rarityLabels, mountSearchText } from '../dist/features/mounts/catalog.js';
import { mountDetails, mountPreview, mountTooltip, mountChips } from '../dist/features/mounts/view.js';
import { mountFamilies, mountTypeInfo, mountBonuses } from '../dist/features/growth/mounts.js';
import { createCatalog } from '../dist/features/map/catalog.js';
import { itemDetails, placeDetails } from '../dist/features/map/view.js';

const data = JSON.parse(fs.readFileSync(new URL('../dist/map/data.json', import.meta.url)));
const catalog = createCatalog(data), engine = new Map(mounts.map(mount => [mount.id, mount]));
const store = { state: { notes: {} }, visited: new Set() };
assert.equal(mountCatalog.length, 27);
assert.equal(new Set(mountCatalog.map(mount => mount.id)).size, 27);
const icons = new Map();
for (const mount of mountCatalog) {
  assert.ok(mountTypes.includes(mount.type));
  assert.ok(rarityLabels[mount.rarity]);
  assert.equal(mount.stages.length, 5);
  assert.ok(mount.description.length > 20);
  assert.ok(mount.care.taste && mount.care.foodType);
  assert.match(mountSearchText(mount.id), new RegExp(mount.type));
  const png = fs.readFileSync(new URL(`../dist/${mount.icon}`, import.meta.url));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [40, 40]);
  if (icons.has(mount.type)) assert.equal(mount.icon, icons.get(mount.type));
  icons.set(mount.type, mount.icon);
  assert.equal(catalog.items.get(mount.id).icon, mount.icon);
  const encounters = data.routes.flatMap(route => route.pins.flatMap(pin => pin.captures.flatMap(c => c.entries.filter(entry => entry.id === mount.id))));
  if (encounters.length) {
    const rare = encounters.some(entry => entry.rare), standard = encounters.some(entry => !entry.rare);
    assert.equal(mount.rarity, rare && standard ? 'mixed' : rare ? 'rare' : 'standard');
  }
  for (const [bond, stage] of mount.stages.entries()) {
    assert.equal(stage.stats.length, 11);
    assert.equal(stage.growth.length, 11);
    assert.ok([...stage.stats, ...stage.growth].every(Number.isFinite));
    assert.deepEqual(stage.growth.slice(0, 9), engine.get(`${mount.id}:${bond}`).growth);
    assert.equal(engine.get(`${mount.id}:${bond}`).en, `${mount.name} · Bond ${bond + 1}`);
    assert.equal(mountRecord(`${mount.id}:${bond}`), mount);
    const html = itemDetails(catalog.items.get(mount.id), catalog, 'kai', { bond });
    assert.match(html, new RegExp(`Bond ${bond + 1}`));
    assert.match(html, /Stat bonus/); assert.match(html, /Growth bonus/);
    assert.equal((html.match(/data-map-mount-bond=/g) || []).length, 5);
    assert.ok(!/undefined|NaN|\[object Object\]/.test(html));
    assert.ok(!/[\u3040-\u30ff\u3400-\u9fff\ufffd]/u.test(html.replace(/(?:data-[\w-]+|src|href)="[^"]*"/g, '')));
  }
}
assert.equal(new Set(icons.values()).size, 5, 'Every mount type has its own sourced icon');
const black = mountCatalog.find(mount => mount.name === 'Black Horse');
assert.deepEqual(mountStats(black.id, 4).stats, [0, 1, 0, 3, 1, 0, 0, 0, 0, 0, 0]);
assert.deepEqual(mountStats(black.id, 4).growth, [5, 5, 0, 10, 5, 0, 0, 0, 0, 0, 0]);
assert.match(mountTooltip(black.id, 4), /flowing black hair/);
assert.match(mountTooltip(black.id, 4), /Spd \+3/);
assert.match(mountTooltip(black.id, 4, 2), /Growth bonuses ×2:.*Spd \+20%/);
assert.match(mountPreview(black.id, 4, 2), /Growth ×2/);
assert.match(mountChips(black.id, 4, 'stats', 2), /Spd <b>\+3</);
assert.doesNotMatch(mountDetails(black.id, { controls: false }), /data-map-mount-bond/);
assert.equal(mountStats(black.id, -1), black.stages[0]);
assert.equal(mountStats(black.id, 6), black.stages[4]);
for (const name of ['Meganius', 'Falicorn']) assert.equal(mountCatalog.find(mount => mount.name === name).rarity, 'mixed');
for (const name of ['Rocinan', 'Bucephalus']) assert.equal(mountCatalog.find(mount => mount.name === name).rarity, 'exclusive');
for (const job of classes.filter(job => job.mountType)) {
  for (const family of mountFamilies(job.id)) {
    assert.equal(family.icon, mountTypeInfo(job.id)[1]);
    for (const [bond, ride] of family.bonds.entries()) {
      assert.deepEqual(mountBonuses(job.id, ride.id), family.stages[bond].growth.slice(0, 9).map(value => value * job.mountMultiplier));
    }
  }
}
for (const route of data.routes) for (const pin of route.pins.filter(pin => pin.captures.length)) {
  const html = placeDetails(pin, catalog, store, route.id);
  assert.match(html, /Bond 5 · Stats/);
  for (const capture of pin.captures) for (const entry of capture.entries) {
    assert.match(html, entry.rare ? /Rare encounter/ : /Standard encounter/);
  }
  assert.doesNotMatch(html, /capture (?:chance|rate)/i);
}
console.log('Mount catalog: 27 sourced English mounts, 135 stat/growth stages, five type icons, location-specific rarity, bond details, tooltips and chariot parity passed.');
