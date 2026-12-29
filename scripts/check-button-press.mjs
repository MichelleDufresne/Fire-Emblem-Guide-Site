import assert from 'node:assert/strict';
import { initFeedback } from '../dist/features/feedback.js';

// Simulate capture events and the desktop audio clock without opening the
// real sound device or changing any settings.
const handlers = new Map(), played = [];
let device, prepared = 0;
globalThis.AudioContext = class {
  constructor() { device = this; }
  state = 'running';
  sampleRate = 48000;
  currentTime = 0;
  createBuffer(_, length) {
    prepared++;
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }
  createBufferSource() {
    return { connect: node => node, start() { played.push(this.buffer); }, stop() {} };
  }
  createGain() { return { connect() {}, gain: { setTargetAtTime() {} } }; }
};
const control = { style: { setProperty() {} }, setAttribute() {}, addEventListener() {} };
globalThis.window = {
  chrome: { webview: {} }, requestIdleCallback: fn => fn(), addEventListener() {}
};
globalThis.document = {
  documentElement: { classList: { contains: () => false } },
  querySelector: () => control,
  addEventListener(type, fn) { handlers.set(type, fn); }
};
initFeedback();
assert.equal(played.length, 0, 'Preparing sounds should be silent');
assert.equal(prepared, 6);

function button(...selectors) {
  return {
    matches: selector => selector.split(',').some(s => selectors.includes(s.trim())),
    closest(selector) { return selector.includes('button') ? this : null; }
  };
}
const map = button('[data-page]'), preview = button('#ui-preview');
function fire(type, target, options = {}) {
  device.currentTime += .65; // Long enough that the rapid-repeat filter cannot hide duplicates.
  handlers.get(type)?.({ type, target, isTrusted: true, button: 0, isPrimary: true, pointerType: 'mouse', ...options });
}
fire('pointerdown', { closest: () => map });
assert.equal(played.length, 1, 'Start on primary press even when hitting a nested icon');
fire('pointerup', map);
fire('click', map);
assert.equal(played.length, 1, 'Long hold should not replay on release');
for (const key of ['Enter', ' ']) {
  const count = played.length;
  fire('keydown', preview, { key });
  assert.equal(played.length, count + 1);
  fire('keydown', preview, { key, repeat: true });
  fire('keyup', preview, { key });
  fire('click', preview);
  assert.equal(played.length, count + 1, key);
}
fire('pointermove', map);
fire('keydown', map, { key: 'ArrowDown' });
fire('click', map, { isTrusted: false });
fire('pointerdown', map, { button: 2 });
fire('pointerdown', button(':disabled'));
fire('pointerdown', button('[data-sidebar-drag]'));
fire('pointerdown', map, { pointerType: 'touch' });
fire('pointercancel', map);
assert.equal(played.length, 3, 'Silent browsing, scrolling, dragging and disabled controls');
fire('click', map);
assert.equal(played.length, 4, 'Assistive click without a prior press should still sound');
assert.equal(played[0], played[3], 'Reuse the switch buffer');
assert.notEqual(played[0], played[1], 'Switch and preview have distinct sounds');
assert.equal(prepared, 6, 'No synchronous synthesis on a warmed device');
console.log('Button feedback passed for immediate playback, holds, keyboard, silent browsing and preloading.');
