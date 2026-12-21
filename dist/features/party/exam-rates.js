import { simulate } from '../../engine.js';
import { prepareSteps } from '../../plan-model.js';
import { minimumExamPassRate } from '../growth/exam.js';

// Completion and view settings do not affect RNG. Cache only the simulation
// inputs so completing a skip can immediately reveal the next exam threshold.
export function createPartyExamRates(predict = simulate) {
  const cache = new WeakMap();
  return function examRates(source) {
    const seed = Number(source.seed);
    if (source.seed == null || String(source.seed).trim() === '' || !Number.isInteger(seed) || seed < 0 || seed > 0x7fffffff) return Promise.resolve(null);
    const plan = structuredClone(source);
    prepareSteps(plan);
    const config = Object.fromEntries(['characterId', 'classId', 'mountId', 'level', 'minimum', 'phase', 'stats', 'rates', 'dead', 'chance', 'passive'].map(key => [key, plan[key]]));
    config.seed = seed;
    config.steps = plan.steps.map(step => Object.fromEntries(['kind', 'classId', 'mountId', 'exams', 'chance', 'rates', 'settlementLevel'].map(key => [key, step[key]])));
    const key = JSON.stringify(config), previous = cache.get(source);
    if (previous?.key === key) return previous.promise;
    const entry = { key, promise: null };
    entry.promise = Promise.resolve().then(() => predict(config)).then(result => result.rows.map(row => minimumExamPassRate(row.examRoll))).catch(() => {
      if (cache.get(source) === entry) cache.delete(source);
      return null;
    });
    cache.set(source, entry);
    return entry.promise;
  };
}

const examRates = createPartyExamRates();
export async function renderPartyExamRates(root, plans, loadRates = examRates) {
  const nodes = [...root.querySelectorAll('[data-party-exam]')];
  await Promise.all(plans.map(async plan => {
    const targets = nodes.filter(node => node.dataset.partyExam === plan.id);
    if (!targets.length) return;
    const rates = await loadRates(plan);
    for (const node of targets) {
      // Ignore old cards if the user completed an action, edited a plan or left.
      if (!root.isConnected || !root.contains(node)) continue;
      const minimum = rates?.[Number(node.dataset.examStep)] ?? null;
      node.querySelector('b').textContent = minimum === null ? '—' : `≥ ${minimum}%`;
      node.title = minimum === null ? 'Exam prediction unavailable. Check the seed and settings in the growth plan.' : `Minimum class exam pass rate for this action: ${minimum}%. Same threshold as Growth plan; the in-game pass rate must be higher than the exam roll.`;
      node.setAttribute('aria-label', minimum === null ? 'Minimum class exam pass rate unavailable' : `Minimum class exam pass rate: ${minimum} percent`);
      node.removeAttribute('aria-busy');
    }
  }));
}
