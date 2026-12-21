import assert from 'node:assert/strict';
import fs from 'node:fs';
import { characters, classes } from '../dist/data.js';
import { routeOrder } from '../dist/character-meta.js';
import { canUseClass, simulate } from '../dist/engine.js';
import { classStats } from '../dist/plan-model.js';
import { annaId, annaJoins, annaStart } from '../dist/features/salvation.js';
import { licenseRoute, licenseBudgetHTML } from '../dist/features/growth/license-budget.js';
import { createCatalog, questMatchesChapter } from '../dist/features/map/catalog.js';
import { characterDetails, createCatalog as createProfiles } from '../dist/features/recruitment/view.js';

const read = name => JSON.parse(fs.readFileSync(new URL('../dist/'+name+'/data.json', import.meta.url)));
const profiles = createProfiles(read('recruitment'));
const catalog = createCatalog(read('map'));
const salvation = catalog.routes.get('salvation');
const updates = profiles.data.characters.filter(c => c.update);
assert.equal(updates.length,4);
for (const c of updates) {
  const p = characters.find(x => x.id===c.id);
  assert.ok(p.playable && routeOrder['隐藏角色'].includes(p.id));
  const q = catalog.quests.get(c.special[0].mapQuest);
  assert.equal(q.recruit,c.name);
  assert.deepEqual(q.routes,['salvation']);
  assert.ok(!questMatchesChapter(q,'3','1') && questMatchesChapter(q,'3','2') && questMatchesChapter(q,'3','6'));
  assert.ok(salvation.pins.some(pin => pin.quests.includes(q.id)));
  assert.ok(!catalog.data.routes.some(r=>r.id!=='salvation'&&r.pins.some(pin=>pin.quests.includes(q.id))));
  assert.ok(characterDetails(c,profiles,{allLevels:new Set()}).includes('data-recruit-quest="'+q.id+'"'));
  if (p.id===annaId) continue;
  assert.equal(p.level,60);
  assert.ok(p.fixedLevel);
  assert.equal(classes.some(j => canUseClass(c.id,j.id,1)),false);
  await assert.rejects(simulate({characterId:c.id,steps:[]}),/fixed level/);
  assert.deepEqual(classStats(c.id,p.base,p.classId),c.records[0].stats);
}
const shop=salvation.pins.find(p=>p.name==='Dagsion').offers.filter(o=>o.shop==='Anna’s Secret Shop');
assert.equal(new Set(shop.map(o=>o.id)).size,6);
assert.equal(shop.reduce((sum,o)=>sum+o.price*o.stock,0),120000);
const anna=updates.find(c=>c.id===annaId),job=classes.find(j=>j.id===anna.classId);
assert.deepEqual(anna.salvationRecords.map(r=>r.level),[42,50,55,60]);
for (const join of annaJoins) {
  const start=annaStart(job,join);
  assert.equal(start.phase,1);
  assert.ok(canUseClass(annaId,start.classId,start.phase));
  assert.ok(canUseClass(annaId,'JID_踊り子',start.phase));
  assert.deepEqual(classStats(annaId,start.stats,start.classId),join.stats);
  assert.deepEqual(anna.salvationRecords.find(r=>r.level===start.level).stats,join.stats);
}
for(const name of ['狄托利希','迪托利希','Dietrich','dietrich'])assert.equal(licenseRoute(name),'dietrich');
const html=licenseBudgetHTML({...annaStart(job),characterId:annaId,steps:[],targetLevel:43},catalog,{}, {route:'dietrich',chapter:8});
assert.match(html,/data-license-map="dietrich" data-compare-chapter="8"/);
for(const name of ['Alecto','Orens','Dagsion'])assert.ok(html.includes(name));
console.log('Salvation recruitment, map destinations, Anna presets, fixed allies and Dietrich budget links passed.');
