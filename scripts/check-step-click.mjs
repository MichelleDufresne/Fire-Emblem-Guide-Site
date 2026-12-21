import assert from 'node:assert/strict';
import { planSkipClickIndex } from '../dist/features/growth/step-click.js';

// Minimal ancestor lookup models real nested badges, icons and controls without
// opening the user's app or touching any saved plans.
function node(selectors, parent = null, properties = {}) {
  return { ...properties, closest(selector) {
    return selector.split(',').some(value => selectors.includes(value)) ? this : parent?.closest(selector) || null;
  } };
}
let exam = false;
const row = node(['[data-plan-row]'], null, { dataset: { planRow: '7' }, classList: { contains: name => name === 'exam-step' && exam } });
const click = (target, overrides = {}) => planSkipClickIndex({ target, button: 0, ...overrides });
for (const field of ['status', 'level', 'class', 'exam-cell']) {
  const cell = node([`td.${field}`], row);
  assert.equal(click(cell), null, `Blank space in ${field} cannot skip`);
  assert.equal(click(node(['span'], cell)), null, `Text in ${field} cannot skip`);
}
const stats = Array.from({ length: 10 }, () => node(['td.gain-cell'], row));
const action = node(['td.plan-step-action'], row);
for (const cell of [...stats, action]) {
  assert.equal(click(cell), 7, 'The nine attributes, total and right action area can skip a level');
  assert.equal(click(node(['span'], cell)), 7, 'Nested gain badges and values use the same click area');
}
for (const tag of ['button', 'input', 'select', 'textarea', 'a', 'label', '[contenteditable]']) {
  assert.equal(click(node(['span'], node([tag], stats[0]))), null, `${tag} interaction must not bubble into Skip`);
}
for (const overrides of [{ button: 1 }, { button: 2 }, { ctrlKey: true }, { shiftKey: true }, { metaKey: true }, { altKey: true }, { defaultPrevented: true }]) {
  assert.equal(click(stats[0], overrides), null, 'Selection gestures and cancelled clicks must not skip');
}
assert.equal(click(row), null);
assert.equal(click(node(['td.gain-cell'])), null, 'Other tables are not Growth plan actions');
const button = node(['button', 'button[data-plan-skip]'], action, { dataset: { planSkip: '7' }, disabled: false });
const icon = node(['svg'], button);
assert.equal(click(button), 7);
assert.equal(click(icon), 7);
assert.equal(click(button, { detail: 0 }), 7, 'Keyboard activation remains available on the explicit button');
exam = true;
for (const cell of [...stats, action]) assert.equal(click(cell), null, 'An exam cannot be restored by clicking its result cells');
assert.equal(click(button), 7, 'Restore is still available through its explicit button');
assert.equal(click(icon), 7);
button.disabled = true;
assert.equal(click(button), null, 'A class-bound skip remains protected');
assert.equal(click(icon), null);
console.log('Growth click boundaries: left fields protected, right result cells skip only, explicit Restore, keyboard controls and class-bound protection passed.');
