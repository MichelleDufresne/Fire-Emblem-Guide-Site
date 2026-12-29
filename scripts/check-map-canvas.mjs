import assert from 'node:assert/strict';
import { createMapCanvas } from '../dist/features/map/canvas.js';

const frames = new Map(), observers = [];
let serial = 0;
globalThis.requestAnimationFrame = callback => { frames.set(++serial, callback); return serial; };
globalThis.cancelAnimationFrame = id => frames.delete(id);
globalThis.devicePixelRatio = 2;
globalThis.window = new EventTarget();
globalThis.ResizeObserver = class { constructor(callback) { this.callback = callback; observers.push(this); } observe() {} disconnect() {} };
globalThis.Image = class { naturalWidth = 4608; decode() { return Promise.resolve(); } };
globalThis.Path2D = class { addPath() {} };
globalThis.fetch = async () => ({ json: async () => [['M0 0L100 100', 0]] });
function element(box = { left: 0, top: 0, width: 800, height: 600 }) {
  return { hidden: false, style: {}, textContent: '', boundsReads: 0, offsetWidth: 100, offsetHeight: 24,
    classList: { add() {}, remove() {} }, setAttribute() {},
    getBoundingClientRect() { this.boundsReads++; return { ...box, right: box.left + box.width, bottom: box.top + box.height }; }
  };
}
function mockCanvas(box) {
  const calls = {}, text = [], context = new Proxy({}, { get(target, key) {
    if (key in target) return target[key];
    return (...args) => { calls[key] = (calls[key] || 0) + 1; if (key === 'fillText') text.push(args[0]); if (key === 'measureText') return { width: args[0].length * 6 }; };
  } });
  return { ...element(box), calls, text, context, events: {}, width: 0, height: 0, getContext: () => context,
    addEventListener(type, callback) { this.events[type] = callback; },
    removeEventListener(type, callback) { assert.equal(this.events[type], callback); delete this.events[type]; },
    setPointerCapture() {}, hasPointerCapture: () => false, remove() { this.removed = true; }
  };
}
const canvasBox = { left: 0, top: 0, width: 800, height: 600 };
const canvas = mockCanvas(canvasBox), terrain = mockCanvas();
globalThis.document = { createElement: () => terrain };
const detailBox = { left: 520, top: 12, width: 268, height: 400 };
const details = element(detailBox); details.hidden = true;
const tracker = element({ left: 76, top: 36, width: 220, height: 56 }); tracker.hidden = true;
const controls = element({ left: 44, top: 436, width: 180, height: 30 }); controls.hidden = true;
const tooltip = element(), percent = element();
const stage = { clientWidth: 800, clientHeight: 600, prepend() {},
  querySelector: selector => selector === 'canvas' ? canvas : selector === '.map-place-label' ? tooltip : percent,
  querySelectorAll: () => [details, tracker, controls]
};
const selections = [], cameraUpdates = [];
const api = createMapCanvas(stage, [{ icon: 'icon.png', name: 'Dungeon' }, { icon: 'town.png', name: 'City' }], pin => selections.push(pin), camera => cameraUpdates.push(camera));
const pin = { id: 'p', name: 'Niraga Mine', x: 200, y: 160, type: 0 };
await api.setMap('kai', 'world', [3072, 2239], { x: 0, y: 0, scale: 1 });
api.update([pin], null, new Set(), new Map());
function flush() { const pending = [...frames]; frames.clear(); for (const [, callback] of pending) callback(); }
flush();
assert.equal(canvas.width, 1600); assert.equal(terrain.width, 1600, 'Both layers retain device-pixel resolution');
const baseDraws = terrain.calls.drawImage, measures = canvas.calls.measureText, boundsReads = canvas.boundsReads;
canvas.onpointermove({ clientX: 200, clientY: 160 }); flush();
assert.equal(terrain.calls.drawImage, baseDraws, 'Hover must reuse terrain and roads');
assert.equal(canvas.calls.measureText, measures, 'Repeated labels must reuse text measurements');
assert.equal(canvas.boundsReads, boundsReads + 1, 'Hover should only read the pointer bounds, not all overlay bounds');
api.update([pin], 'p', new Set(), new Map()); flush();
assert.equal(terrain.calls.drawImage, baseDraws, 'Selection redraws only the marker layer');
const initialCamera = api.camera();
canvas.onpointerdown({ button: 0, pointerId: 1, clientX: 200, clientY: 160 });
canvas.onpointerup({ pointerId: 1 }); flush();
assert.equal(selections[0], pin); assert.deepEqual(api.camera(), initialCamera);
canvas.text.length = 0;
api.update([pin], 'p', new Set(), new Map([['p', 'match']]), new Map([['p', [{ code: 'I', color: '#28765f' }, { code: 'II', color: '#79539c' }, { code: 'III', color: '#956b22' }]]])); flush();
assert.deepEqual(canvas.text.filter(text => ['I', 'II', 'III'].includes(text)), ['I', 'II', 'III']);
assert.equal(terrain.calls.drawImage, baseDraws, 'Three-grade badges must reuse the cached terrain');
assert.deepEqual(api.camera(), initialCamera);
canvas.text.length = 0;
api.update([pin], null, new Set(), new Map()); flush();
assert.ok(!canvas.text.some(text => ['I', 'II', 'III'].includes(text)), 'Switching away removes badges');
for (let i = 0; i < 20; i++) canvas.events.wheel({ deltaY: -2, clientX: 200, clientY: 160, preventDefault() {} });
assert.equal(frames.size, 1, 'Wheel events must share one animation frame');
flush();
assert.equal(terrain.calls.drawImage, baseDraws + 1);
assert.equal(cameraUpdates.length, 20);
const beforePanel = terrain.calls.drawImage;
details.hidden = false; observers[1].callback(); flush();
assert.equal(terrain.calls.drawImage, beforePanel, 'Resizing a detail overlay must not repaint terrain');
canvas.onpointerdown({ button: 0, pointerId: 1, clientX: 400, clientY: 400 });
for (let i = 0; i < 20; i++) canvas.onpointermove({ clientX: 420 + i, clientY: 400 });
assert.equal(frames.size, 1, 'Pointer movements must share one animation frame');
flush(); canvas.onpointerup({ pointerId: 1 });
assert.equal(terrain.calls.drawImage, beforePanel + 1);
const savedCamera = api.camera();
for (const layer of [terrain, canvas]) {
  const terrainDraws = terrain.calls.drawImage, roadStrokes = terrain.calls.stroke, markerFrames = canvas.calls.clearRect;
  const transforms = layer.calls.setTransform;
  layer.context.imageSmoothingQuality = 'low';
  layer.events.contextrestored();
  flush();
  assert.equal(layer.calls.setTransform, transforms + 1);
  assert.equal(layer.context.imageSmoothingQuality, 'high');
  assert.equal(terrain.calls.drawImage, terrainDraws + 1);
  assert.ok(terrain.calls.stroke > roadStrokes);
  assert.equal(canvas.calls.clearRect, markerFrames + 1);
  assert.deepEqual(api.camera(), savedCamera);
}
const drawsBeforeFocus = terrain.calls.drawImage;
window.dispatchEvent(new Event('focus')); flush();
assert.equal(terrain.calls.drawImage, drawsBeforeFocus + 1, 'Refocusing the app repaints a stale terrain surface');

// Locate is explicit. Neither showing a result nor moving the camera should select another pin.
const selectionCount = selections.length, cameraCount = cameraUpdates.length;
const distant = { ...pin, id: 'distant', x: 2880, y: 2020 };
api.update([pin, distant], distant.id, new Set(), new Map()); flush();
assert.deepEqual(api.camera(), savedCamera);
api.locate(distant); flush();
const located = api.camera();
assert.equal(located.scale, 1.5);
assert.equal(located.x + distant.x * located.scale, detailBox.left / 2);
assert.equal(located.y + distant.y * located.scale, stage.clientHeight / 2);
assert.equal(cameraUpdates.length, cameraCount + 1);
assert.deepEqual(cameraUpdates.at(-1), located);
assert.equal(selections.length, selectionCount);
assert.ok(canvas.text.includes(distant.name));

// A 360px-wide stage at 80% UI zoom. Overlays can change before their resize observer fires.
api.zoom(2); flush();
stage.clientWidth = 360; stage.clientHeight = 560;
Object.assign(canvasBox, { left: 36, top: 28, width: 288, height: 448 });
observers[0].callback(); flush();
Object.assign(detailBox, { left: 116, top: 104, width: 200, height: 320 });
tracker.hidden = controls.hidden = false;
api.locate(pin); flush();
const narrow = api.camera();
assert.equal(narrow.scale, 3, 'Locating a pin must preserve a closer zoom');
assert.equal(narrow.x + pin.x * narrow.scale, 50, 'Center in the first 100px to the left of details');
assert.equal(narrow.y + pin.y * narrow.scale, (80 + 510) / 2, 'Center between tracker and zoom controls');
assert.deepEqual(cameraUpdates.at(-1), narrow);
tracker.hidden = controls.hidden = details.hidden = true;
api.locate(pin); flush();
const centered = api.camera();
assert.equal(centered.x + pin.x * centered.scale, stage.clientWidth / 2);
assert.equal(centered.y + pin.y * centered.scale, stage.clientHeight / 2);
api.locate(null); api.locate({ x: NaN, y: 100 });
assert.deepEqual(api.camera(), centered);
api.update([pin, distant], null, new Set(), new Map([[pin.id, 'source'], [distant.id, 'source']]));
api.fitSources(); flush();
const overview = api.camera();
for (const point of [pin, distant]) {
  const x = overview.x + point.x * overview.scale, y = overview.y + point.y * overview.scale;
  assert.ok(x > 20 && x < stage.clientWidth - 20 && y > 20 && y < stage.clientHeight - 20);
}
assert.deepEqual(cameraUpdates.at(-1), overview);
const nearby = { ...pin, id: 'nearby', x: pin.x + 60 };
const town = { ...pin, id: 'town', type: 1, x: pin.x + 100 };
api.update([pin, nearby, town], null, new Set(), new Map([[pin.id, 'source']]), undefined, true);
let iconsDrawn = canvas.calls.drawImage;
flush();
assert.equal(canvas.calls.drawImage - iconsDrawn, 1, 'Only sources appear in the overview');
iconsDrawn = canvas.calls.drawImage;
api.locate(pin); flush();
assert.equal(canvas.calls.drawImage - iconsDrawn, 2, 'Show a nearby town, but hide unrelated gathering points');
api.destroy(); assert.equal(terrain.removed, true); assert.equal(frames.size, 0);
assert.equal(canvas.events.contextrestored, undefined);
assert.equal(terrain.events.contextrestored, undefined);
console.log('Map rendering, layer recovery, focus redraw and camera checks passed.');
