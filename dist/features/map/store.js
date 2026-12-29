import { history } from '../history.js';

const key = 'emblem-map-v1';
const defaults = { route: 'leda', view: 'world', visited: [], notes: {}, camera: {}, completed: [], tracked: null, tab: 'places', questTab: 'side' };
const sessions = new WeakMap();
const snapshot = state => structuredClone({ visited: state.visited, completed: state.completed, notes: state.notes, tracked: state.tracked });

export function createMapStore({ storage = globalThis.localStorage, undo = history, supplies = false } = {}) {
  const state = { ...structuredClone(defaults), ...JSON.parse(storage.getItem(key) || '{}') };
  // Both screens share progress. Opening the fixed guide must leave the atlas
  // on the route, layer and tab the player was browsing.
  const atlas = supplies && { route: state.route, view: state.view, tab: state.tab };
  if (supplies) Object.assign(state, { route: 'theodora', view: 'world', tab: 'supplies' });
  function write() {
    storage.setItem(key, JSON.stringify(atlas ? { ...state, ...atlas } : state));
  }
  const visited = new Set(state.visited);
  const completed = new Set(state.completed);
  if (!sessions.has(undo)) sessions.set(undo, new Set());
  const active = sessions.get(undo);
  if (!undo.has('map')) undo.register('map', snapshot(state), data => {
    const saved = { ...structuredClone(defaults), ...JSON.parse(storage.getItem(key) || '{}'), ...data };
    storage.setItem(key, JSON.stringify(saved));
    active.forEach(restore => restore(data));
  });
  let timer, cameraTimer;
  function capture(mergeKey = '') {
    state.visited = [...visited]; state.completed = [...completed];
    undo.record('map', snapshot(state), { label: 'Edit map', mergeKey });
  }
  function save() {
    clearTimeout(timer);
    clearTimeout(cameraTimer);
    capture();
    write();
    if (storage === globalThis.localStorage) globalThis.window?.dispatchEvent?.(new Event('map-saved'));
  }
  function scheduleSave(mergeKey = '') {
    capture(mergeKey);
    clearTimeout(timer);
    timer = setTimeout(save, 180);
  }
  function scheduleViewSave() {
    clearTimeout(cameraTimer);
    cameraTimer = setTimeout(write, 140);
  }
  function toggle(set, id) { set.has(id) ? set.delete(id) : set.add(id); save(); }
  function restore(data) {
    clearTimeout(timer);
    Object.assign(state, structuredClone(data));
    visited.clear(); state.visited.forEach(id => visited.add(id));
    completed.clear(); state.completed.forEach(id => completed.add(id));
    api.onRestore?.();
  }
  active.add(restore);
  const api = { state, visited, completed, save, scheduleSave, scheduleViewSave, scheduleCameraSave: scheduleViewSave, toggle, destroy() { save(); active.delete(restore); } };
  return api;
}
