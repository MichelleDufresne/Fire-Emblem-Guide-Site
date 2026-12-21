import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { characters, classes } from '../dist/data.js';
import { simulate } from '../dist/engine.js';
import { minimumExamPassRate, examCellHTML } from '../dist/features/growth/exam.js';

for (const [roll, rate] of [[0, 1], [6.84, 7], [25, 26], [51.68, 52], [83.27, 84], [98.65, 99], [99, 100], [99.9999, 100]]) {
  assert.equal(minimumExamPassRate(roll), rate);
  const html = examCellHTML({ examRoll: roll });
  assert.match(html, new RegExp(`</small>${rate}%`));
  assert.doesNotMatch(html, /<input|<select|<button|class="cell-rng/);
}
for (const roll of [null, undefined, NaN, Infinity, -1, 100]) assert.equal(minimumExamPassRate(roll), null);
assert.match(examCellHTML({ examRoll: null }), /unavailable/);
assert.match(examCellHTML({ examRoll: 99.9999 }, { showRng: true }), />99\.9999<\/span>/);
assert.match(examCellHTML({ examRoll: 6.84 }, { expanded: true, previous: { examRoll: 83.27 } }), /Previous minimum: 84%/);
assert.match(examCellHTML({ examRoll: 6.84 }, { expanded: true, previous: { examRoll: 83.27 } }), /83\.27 → 6\.84/);

const originalFetch = globalThis.fetch;
globalThis.fetch = async url => new Response(await fs.readFile(url));
try {
  const character = characters.find(person => person.en === 'Sirocco');
  const job = classes.find(job => job.en === 'Soldier');
  const config = { characterId: character.id, classId: job.id, level: 3, phase: 0, minimum: 2, stats: character.base.slice(), mountId: '' };
  for (const seed of [0, 1, 0x580d2072, 0x7fffffff]) {
    const baseline = await simulate({ ...config, seed, steps: [{ kind: 'exam' }] });
    const roll = baseline.rows[0].examRoll, minimum = minimumExamPassRate(roll);
    const equal = await simulate({ ...config, seed, steps: [{ kind: 'exam', chance: roll }] });
    const below = await simulate({ ...config, seed, steps: [{ kind: 'exam', chance: minimum - 1 }] });
    const passing = await simulate({ ...config, seed, steps: [{ kind: 'exam', chance: minimum }] });
    assert.equal(equal.rows[0].examSuccess, false, 'Equal pass rate and exam roll must fail');
    assert.equal(below.rows[0].examSuccess, false);
    assert.equal(passing.rows[0].examSuccess, true);
    assert.equal(passing.rows[0].examRoll, roll);
    assert.equal(passing.seed, baseline.seed, 'The displayed threshold must not consume another RNG draw');
  }
  const legacy = await simulate({ ...config, seed: 0x580d2072, steps: [{ exams: 2 }, { kind: 'exam' }, {}] });
  const snapshot = structuredClone(legacy);
  const html = examCellHTML(legacy.rows[0], { showRng: true });
  assert.match(html, /2 prior exams/);
  assert.match(html, new RegExp(`</small>${minimumExamPassRate(legacy.rows[0].examRoll)}%`));
  legacy.rows.forEach(row => examCellHTML(row, { expanded: true }));
  assert.deepEqual(legacy, snapshot, 'Read-only exam rendering must preserve saved extra exams, skips, stats and seeds');
} finally { globalThis.fetch = originalFetch; }
console.log('Exam display: strict pass thresholds, integer boundaries, raw-roll precision, preview changes, no editable fields and legacy RNG preservation passed.');
