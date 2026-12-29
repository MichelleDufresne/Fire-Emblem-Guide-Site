import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as view from '../dist/features/map/view.js';
import { questMatchesChapter, routeChapters, createCatalog } from '../dist/features/map/catalog.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(project, 'dist');
const data = JSON.parse(fs.readFileSync(path.join(dist, 'map/data.json'), 'utf8'));
const files = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(directory, entry.name)) : [path.join(directory, entry.name)]);
const javascript = [...files(dist), ...files(path.join(project, 'scripts')), path.join(project, 'launch.js'), path.join(project, 'server.js')].filter(file => /\.(m?js)$/.test(file));
for (const file of javascript) execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });

function index(entries, label) {
  const result = new Map(entries.map(entry => [entry.id, entry]));
  assert.equal(result.size, entries.length, `${label}: duplicate IDs`);
  return result;
}
function english(text, label, optional = false) {
  assert.equal(typeof text, 'string', `${label}: missing text`);
  if (!optional) assert.ok(text.trim(), `${label}: empty text`);
  assert.ok(!/[\u3040-\u30ff\u3400-\u9fff\ufffd]/u.test(text), `${label}: untranslated or damaged text`);
}
function asset(file) {
  const absolute = path.resolve(dist, file);
  assert.ok(absolute.startsWith(dist + path.sep), `Asset outside dist: ${file}`);
  assert.ok(fs.statSync(absolute).size > 0, `Empty asset: ${file}`);
  if (file.endsWith('.png')) assert.equal(fs.readFileSync(absolute).subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `Invalid PNG: ${file}`);
}
function references(ids, entries, label) {
  for (const id of ids) assert.ok(entries.has(id), `${label}: unresolved ${id}`);
}
function html(text, label) {
  assert.ok(!/\b(?:undefined|NaN)\b|\[object Object\]/.test(text), `${label}: invalid rendered value`);
  english(text.replace(/(?:data-[\w-]+|src|href)="[^"]*"/g, ''), label);
}

for (const key of ['items', 'quests', 'battles', 'routes']) index(data[key], key);
const catalog = createCatalog(data);
const store = { state: { notes: {}, tracked: null }, visited: new Set(), completed: new Set() };
for (const item of data.items) {
  english(item.name, item.id);
  english(item.description, `${item.id} description`, true);
  english(item.category, `${item.id} category`);
  asset(item.icon);
  html(view.itemDetails(item, catalog, 'leda'), item.name);
}
for (const type of data.types) { english(type.name, `Type ${type.id}`); asset(type.icon); }

function checkDate(date) {
  if (!date) return;
  assert.ok(date.month >= 1 && date.month <= 12 && date.day >= 1 && date.day <= 31, `Invalid date: ${JSON.stringify(date)}`);
  assert.ok(date.time >= 0 && date.time <= 2400 && date.time % 100 < 60, `Invalid time: ${JSON.stringify(date)}`);
}
for (const quest of data.quests) {
  for (const field of ['name', 'objective', 'category']) english(quest[field], `${quest.id} ${field}`);
  english(quest.client, `${quest.id} client`, true);
  assert.ok(quest.routes.length, `${quest.id}: no routes`);
  assert.ok(quest.part <= quest.endPart, `${quest.id}: inverted part range`);
  references(quest.routes, catalog.routes, quest.id);
  references([...quest.delivery, ...quest.rewards], catalog.items, quest.id);
  references([...quest.requirements, ...quest.conflicts], catalog.quests, quest.id);
  quest.flags.forEach(flag => english(flag, `${quest.id} requirement`));
  for (const route of quest.routes) {
    for (const time of quest.timing[route]) {
      checkDate(time.gate); checkDate(time.deadline);
      time.windows.forEach(window => { checkDate(window.start); checkDate(window.end); });
    }
    html(view.questDetails(quest, catalog, store, route), `${quest.name} ${route}`);
  }
}

let pinCount = 0;
for (const route of [...data.routes, { id: 'capital', pins: data.city.pins }]) {
  index(route.pins, route.id);
  const dimensions = route.id === 'capital' ? data.city : data;
  for (const pin of route.pins) {
    pinCount++;
    english(pin.name, pin.id);
    assert.ok(Number.isFinite(pin.x) && pin.x >= 0 && pin.x <= dimensions.width, `${pin.id}: invalid x`);
    assert.ok(Number.isFinite(pin.y) && pin.y >= 0 && pin.y <= dimensions.height, `${pin.id}: invalid y`);
    assert.ok(data.types[pin.type], `${pin.id}: invalid type`);
    references(pin.items, catalog.items, pin.id);
    references(pin.quests, catalog.quests, pin.id);
    for (const group of pin.groups) {
      references(group.requires, catalog.quests, pin.id);
      for (const entry of group.entries) {
        references([entry.id], catalog.items, pin.id);
        references(entry.requires, catalog.quests, pin.id);
        assert.ok(entry.weight >= 0, `${pin.id}: negative gathering weight`);
      }
    }
    for (const pool of pin.pools) for (const entry of pool) {
      references([entry.id], catalog.items, pin.id);
      assert.ok(entry.count > 0 && entry.weight >= 0, `${pin.id}: invalid drop`);
    }
    html(view.placeDetails(pin, catalog, store, route.id === 'capital' ? 'leda' : route.id), pin.name);
  }
  if (route.id !== 'capital') {
    const roads = JSON.parse(fs.readFileSync(path.join(dist, `map/${route.id}-roads.json`), 'utf8'));
    assert.ok(roads.length > 0);
    for (const [d, kind] of roads) assert.ok(/^M/.test(d) && [0, 1].includes(kind), `${route.id}: invalid road`);
    html(view.chapterResults(routeChapters(data, route.id), catalog, route.id, store.completed, '', false), `${route.id} chapter list`);
  }
}
index(data.chapters, 'Chapters');
for (const chapter of data.chapters) references(chapter.battles, catalog.battles, chapter.id);
for (const battle of data.battles) {
  english(battle.name, battle.id);
  [...battle.victory, ...battle.defeat].forEach(text => english(text, `${battle.id} objective`));
  assert.ok(battle.mapSize.every(size => size > 0), `${battle.id}: invalid battlefield size`);
  html(view.battleDetails(battle, catalog, store, 'leda'), battle.name);
}

assert.deepEqual(catalog.quests.get('SQID_道具屋へようこそ！').routes, ['kai', 'dietrich', 'theodora', 'leda']);
assert.ok(!catalog.quests.get('SQID_オリンピア交渉3').routes.includes('kai'));
assert.ok(!questMatchesChapter({ part: 1, endPart: 1, start: 3, end: 4 }, '1', '2'));
assert.ok(questMatchesChapter({ part: 1, endPart: 1, start: 3, end: 4 }, '1', '4'));
assert.ok(!questMatchesChapter({ part: 1, endPart: 1, start: 3, end: 4 }, '2', 'all'));
asset('./map/world-hd.png'); asset('./map/capital.webp');
const terrain = fs.readFileSync(path.join(dist, 'map/world-hd.png'));
assert.deepEqual([terrain.readUInt32BE(16), terrain.readUInt32BE(20)], [4608,3359], 'World terrain must retain its original resolution');
assert.ok(fs.existsSync(path.join(project, 'Start Emblem.cmd')));
assert.ok(fs.existsSync(path.join(project, 'desktop/Emblem.csproj')));
const desktop = path.join(project, 'desktop-app');
if (fs.existsSync(desktop)) {
  const executable = path.join(desktop, 'Emblem.exe');
  assert.ok(fs.existsSync(executable), 'Emblem.exe');
  const dependencies = ['Emblem.dll', 'WebView2Loader.dll'];
  if (fs.existsSync(path.join(desktop, 'Emblem.dll'))) {
    for (const name of dependencies) assert.ok(fs.existsSync(path.join(desktop, name)), name);
  } else {
    // The portable build lists its embedded files in the bundle manifest at the end of the executable.
    const fd = fs.openSync(executable, 'r');
    try {
      const size = fs.fstatSync(fd).size;
      const manifest = Buffer.alloc(Math.min(size, 1024 * 1024));
      fs.readSync(fd, manifest, 0, manifest.length, size - manifest.length);
      for (const name of [...dependencies, 'dist/index.html', 'dist/app.js']) assert.ok(manifest.includes(name), name);
    } finally { fs.closeSync(fd); }
  }
}
assert.ok(!fs.existsSync(path.join(project, '启动.cmd')));
console.log(`Syntax: ${javascript.length} JavaScript modules passed.`);
console.log(`English text and references: ${data.items.length} items, ${data.quests.length} quests, ${data.chapters.length} chapters, ${data.battles.length} battles, ${pinCount} pins passed.`);
console.log('Local assets, rendered data templates, route exclusions, chapter ranges and English launcher passed.');
await import('./check-growth.mjs');
await import('./check-exam.mjs');
await import('./check-step-click.mjs');
await import('./check-progress.mjs');
await import('./check-party-plans.mjs');
await import('./check-plan-groups.mjs');
await import('./check-party-exams.mjs');
await import('./check-plan-workflow.mjs');
await import('./check-license-budget.mjs');
await import('./check-class-picker.mjs');
await import('./check-ui-sound.mjs');
await import('./check-mounts.mjs');
await import('./check-recruitment.mjs');
await import('./check-salvation.mjs');
await import('./check-map-labels.mjs');
await import('./check-history.mjs');

await import('./check-map-sources.mjs');
await import('./check-materials.mjs');
await import('./check-licenses.mjs');
await import('./check-three-houses.mjs');
for (const check of ['check-button-press.mjs', 'check-journals.mjs', 'check-sidebar.mjs', 'check-map-interaction.mjs', 'check-map-canvas.mjs']) execFileSync(process.execPath, [path.join(project, 'scripts', check)], { stdio: 'inherit' });
