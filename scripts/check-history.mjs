import assert from 'node:assert/strict';
import { createHistory, journalSnapshot, restoreJournal } from '../dist/features/history.js';
import { createMapStore } from '../dist/features/map/store.js';

const history = createHistory(3);
let value = { text: '', count: 0 }, restored = 0;
history.register('journal', value, next => { value = next; restored++; });
assert.equal(history.undo(), false);
history.record('journal', value);
assert.equal(history.status.id, undefined);
for (const [text, time] of [['A', 100], ['AB', 200], ['ABC', 300]]) {
  value.text = text; history.record('journal', value, { label: 'Rename', mergeKey: 'name', time });
}
assert.ok(history.undo()); assert.equal(value.text, '');
assert.equal(history.undo(), false);
assert.ok(history.redo()); assert.equal(value.text, 'ABC');
history.undo(); value.count = 1; history.record('journal', value);
assert.equal(history.redo(), false);
for (let count = 2; count <= 5; count++) { value.count = count; history.record('journal', value); }
for (let i = 0; i < 3; i++) assert.ok(history.undo());
assert.equal(value.count, 2); assert.equal(history.undo(), false);
assert.ok(restored > 0);

const state = { lists: [{ id: 'a' }], people: [{ id: 'p', note: 'Before' }], groups: [], entries: [], growth: {},
  plans: [{ id: 'plan', steps: [{ kind: 'level', expanded: false }], selectedStep: 0, showRng: false }], page: 'party', activeList: 'a', activePlan: 'plan' };
const baseline = journalSnapshot(state);
state.page = 'plan'; state.plans[0].showRng = true; state.plans[0].steps[0].expanded = true;
assert.deepEqual(journalSnapshot(state), baseline);
state.people[0].note = 'After';
restoreJournal(state, baseline);
assert.equal(state.people[0].note, 'Before');
assert.equal(state.page, 'plan'); assert.equal(state.plans[0].showRng, true); assert.equal(state.plans[0].steps[0].expanded, true);
restoreJournal(state, { ...baseline, plans: [] });
assert.equal(state.page, 'party'); assert.equal(state.activePlan, undefined);

const storageData = new Map(), storage = { getItem: key => storageData.get(key) || null, setItem: (key, value) => storageData.set(key, value) };
const shared = createHistory();
const record = shared.record;
let recorded = 0;
shared.record = (...args) => { recorded++; return record(...args); };
let party = { count: 1 };
shared.register('journal', party, value => { party = value; });
let map = createMapStore({ storage, undo: shared });
for (let i = 0; i < 30; i++) { map.state.camera.leda = { x: i, y: 3, scale: .8 }; map.scheduleCameraSave(); }
assert.equal(recorded, 0, 'Camera gestures must not clone and record the edit history');
await new Promise(resolve => setTimeout(resolve, 330));
assert.equal(JSON.parse(storage.getItem('emblem-map-v1')).camera.leda.x, 29);
assert.equal(shared.status.id, undefined);
map.state.camera.leda = { x: 2, y: 3, scale: .8 }; map.state.route = 'kai'; map.save();
assert.equal(shared.status.id, undefined, 'Camera and route navigation must not create undo entries');
map.toggle(map.visited, 'place-a');
party.count = 2; shared.record('journal', party);
map.state.notes['place-a'] = 'A note'; map.scheduleSave('note:place-a');
map.destroy();
assert.ok(shared.undo(), 'A note remains undoable after leaving the map');
map = createMapStore({ storage, undo: shared });
assert.equal(map.state.notes['place-a'], undefined);
assert.ok(map.visited.has('place-a')); assert.equal(map.state.route, 'kai');
assert.deepEqual(map.state.camera.leda, { x: 2, y: 3, scale: .8 });
shared.undo(); assert.equal(party.count, 1);
shared.undo(); assert.equal(map.visited.size, 0);
shared.redo(); assert.ok(map.visited.has('place-a'));
shared.redo(); assert.equal(party.count, 2);
shared.redo(); assert.equal(map.state.notes['place-a'], 'A note');
map.state.notes['place-a'] = 'Pending note'; map.scheduleSave('note:place-a');
shared.undo();
await new Promise(resolve => setTimeout(resolve, 220));
assert.equal(JSON.parse(storage.getItem('emblem-map-v1')).notes['place-a'], 'A note', 'A delayed save must not overwrite Undo');
map.toggle(map.completed, 'kai:quest-a');
assert.equal(shared.redo(), false);
map.destroy();
console.log('History: edit grouping, redo branches, history limits, view preservation, cross-page map/journal actions and pending-save cancellation passed.');
