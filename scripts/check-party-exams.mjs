import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { characters, classes, mounts } from '../dist/data.js';
import { simulate } from '../dist/engine.js';
import { createPlan, prepareSteps, simulatePlan, applyPlanClass, applyPlanMount } from '../dist/plan-model.js';
import { minimumExamPassRate } from '../dist/features/growth/exam.js';
import { markPlanSteps } from '../dist/features/growth/progress.js';
import { createPartyExamRates, renderPartyExamRates } from '../dist/features/party/exam-rates.js';
import { linkedPlansHTML } from '../dist/features/party/plan-view.js';

const character = characters.find(person => person.en === 'Leda');
const civilian = classes.find(job => job.en === 'Civilian'), soldier = classes.find(job => job.en === 'Soldier');
const plan = createPlan({ characterId: character.id, classId: civilian.id, level: 1, phase: 0, minimum: 2, stats: character.base.slice() }, {
  id: 'exam-plan', seed: '0x2e4de38a', targetLevel: 4,
  steps: [{ kind: 'level' }, { kind: 'exam', classId: soldier.id, classEdited: true }, { kind: 'exam' }, { kind: 'level' }, { kind: 'exam' }]
});
prepareSteps(plan);
const state = { lists: [{ id: 'party', planIds: [plan.id] }], people: [], plans: [plan] };
const ui = { esc: value => String(value ?? ''), icon: () => '', portrait: () => '', characterName: () => 'Leda', jobName: id => classes.find(job => job.id === id)?.en || 'Class', mountName: () => 'Mount', routeLabel: route => route };
const render = () => linkedPlansHTML(state, 'party', ui);
const actionHTML = (html, phase) => html.match(new RegExp(`<li[^>]*data-action-state="${phase}"[\\s\\S]*?<\\/li>`))?.[0];
function fakeRoot(html) {
  const root = { isConnected: true, nodes: [], querySelectorAll: () => root.nodes, contains: node => root.nodes.includes(node), rebuild };
  function rebuild(html) {
    root.nodes = [...html.matchAll(/data-party-exam="([^"]+)" data-exam-step="(\d+)"/g)].map(([, id, step]) => ({
      dataset: { partyExam: id, examStep: step }, value: { textContent: '…' }, attrs: { 'aria-busy': 'true' },
      querySelector() { return this.value; }, setAttribute(key, value) { this.attrs[key] = value; }, removeAttribute(key) { delete this.attrs[key]; }
    }));
  }
  rebuild(html); return root;
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async url => new Response(await fs.readFile(url));
try {
  let calculations = 0;
  const load = createPartyExamRates(config => { calculations++; return simulate(config); });
  const snapshot = JSON.stringify(plan), baseline = await simulatePlan(structuredClone(plan));
  const first = await load(plan);
  assert.deepEqual(first, baseline.rows.map(row => minimumExamPassRate(row.examRoll)), 'Party thresholds must exactly match Growth plan, including class-bound skips');
  assert.equal(JSON.stringify(plan), snapshot, 'Predicting card rates must not mutate the saved plan');
  assert.equal(calculations, 1, 'One simulation obtains all exam values without per-skip previews');
  const root = fakeRoot(render());
  assert.match(actionHTML(render(), 'current'), /data-exam-step="1"/);
  assert.match(actionHTML(render(), 'next'), /data-exam-step="4"/);
  await renderPartyExamRates(root, [plan], load);
  for (const node of root.nodes) {
    assert.equal(node.value.textContent, `≥ ${first[Number(node.dataset.examStep)]}%`);
    assert.match(node.title, /Minimum class exam pass rate/);
    assert.equal(node.attrs['aria-busy'], undefined);
  }
  markPlanSteps(plan, [1], true);
  root.rebuild(render());
  assert.match(actionHTML(render(), 'current'), /data-exam-step="2"/, 'Complete advances to the next exam within the same Skip group');
  await renderPartyExamRates(root, [plan], load);
  assert.equal(root.nodes[0].value.textContent, `≥ ${first[2]}%`);
  assert.equal(calculations, 1, 'Completion should reuse predictions without another simulation');
  markPlanSteps(plan, [2], true);
  root.rebuild(render());
  assert.match(actionHTML(render(), 'previous'), /data-exam-step="2"/, 'Previous shows the last completed exam in its group');
  assert.match(actionHTML(render(), 'current'), /data-exam-step="4"/);
  await renderPartyExamRates(root, [plan], load);
  markPlanSteps(plan, [2], false);
  root.rebuild(render());
  await renderPartyExamRates(root, [plan], load);
  assert.equal(root.nodes[0].value.textContent, `≥ ${first[2]}%`, 'Undo restores the reopened exam value');
  plan.name = 'Renamed'; plan.showRng = true; plan.selectedStep = 4;
  assert.equal(await load(plan), first);
  assert.equal(calculations, 1, 'View settings and names do not invalidate RNG predictions');

  plan.seed = '0x580d2072';
  const seedRates = await load(plan);
  assert.notDeepEqual(seedRates, first);
  assert.equal(calculations, 2);
  const horseJob = classes.find(job => job.en === 'Light Cavalry'), horse = mounts.find(mount => mount.type === horseJob.mountType);
  applyPlanClass(plan, horseJob.id, [1]); prepareSteps(plan);
  await load(plan); assert.equal(calculations, 3);
  applyPlanMount(plan, horse.id, [1]); prepareSteps(plan);
  await load(plan); assert.equal(calculations, 4, 'Mount changes invalidate subsequent exam predictions');
  plan.rates = Array(9).fill(50); plan.steps[0].exams = 2;
  const updated = await load(plan), growth = await simulatePlan(structuredClone(plan));
  assert.equal(calculations, 5);
  assert.deepEqual(updated, growth.rows.map(row => minimumExamPassRate(row.examRoll)), 'Custom growth and legacy extra exams use the same RNG path');
  const reloaded = JSON.parse(JSON.stringify(plan));
  assert.deepEqual(await load(reloaded), updated, 'Predictions survive JSON export/import');
  const invalid = { ...plan, seed: '' };
  const unavailable = fakeRoot(render());
  await renderPartyExamRates(unavailable, [invalid], load);
  assert.ok(unavailable.nodes.every(node => node.value.textContent === '—'));
  assert.equal(calculations, 6, 'A missing seed must not be treated as zero');
  const failed = createPartyExamRates(async () => { throw Error('Unavailable engine'); });
  await renderPartyExamRates(unavailable, [plan], failed);
  assert.ok(unavailable.nodes.every(node => node.attrs['aria-label'].includes('unavailable')));

  let resolve;
  const staleRoot = fakeRoot(render()), oldNodes = staleRoot.nodes;
  const pending = renderPartyExamRates(staleRoot, [plan], () => new Promise(done => { resolve = done; }));
  staleRoot.rebuild(render());
  resolve(updated); await pending;
  assert.ok([...oldNodes, ...staleRoot.nodes].every(node => node.value.textContent === '…'), 'A late result cannot write to replaced cards');
  const detached = renderPartyExamRates(staleRoot, [plan], () => new Promise(done => { resolve = done; }));
  staleRoot.isConnected = false; resolve(updated); await detached;
  assert.ok(staleRoot.nodes.every(node => node.value.textContent === '…'), 'Leaving Party prevents delayed DOM updates');
} finally { globalThis.fetch = originalFetch; }
console.log('Party exam rates: Growth plan parity, class/skip step selection, completion/undo, cached predictions, setting changes, reload and stale-card guards passed.');
