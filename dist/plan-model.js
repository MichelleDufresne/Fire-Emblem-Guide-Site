import { simulate } from './engine.js';
import { characters, classes } from './data.js';
import { compatibleMount } from './features/growth/mounts.js';

const charactersById = new Map(characters.map(character => [character.id, character]));
const classesById = new Map(classes.map(job => [job.id, job]));

export function createPlan(config, overrides = {}) {
  return { id: crypto.randomUUID(), name: '', characterId: config.characterId, classId: config.classId,
    route: config.route || '', mountId: config.mountId || '', level: config.level, minimum: config.minimum,
    phase: config.phase, rates: config.rates?.slice() || null, stats: config.stats.slice(), personId: config.personId,
    seed: '', targetLevel: Math.min(99, Math.max(45, config.level + 1)), steps: [], selectedStep: 0,
    showRng: false, showStats: false, showClassBonuses: false, modifierClassId: '', ...overrides };
}

export function classStats(characterId, attributes, classId) {
  const job = classesById.get(classId), character = charactersById.get(characterId);
  return attributes.map((value, index) => value === null ? null : Math.max(0,
    Math.min(value, character.caps[index], job.caps[index]) + job.modifier[index]));
}

export function compareClassStats(characterId, attributes, currentClassId, nextClassId) {
  const current = classStats(characterId, attributes, currentClassId);
  const next = classStats(characterId, attributes, nextClassId);
  const currentJob = classesById.get(currentClassId), nextJob = classesById.get(nextClassId);
  const delta = next.map((value, index) => value === null
    ? nextJob.modifier[index] - currentJob.modifier[index] : value - current[index]);
  const known = next.every(value => value !== null);
  return { current, next, delta, known, total: known ? next.reduce((sum, value) => sum + value, 0) : null,
    totalDelta: delta.reduce((sum, value) => sum + value, 0) };
}

export function displayPlanStats(plan, row, before = false) {
  const attributes = before ? row.beforeStats : row.stats;
  const gains = before ? row.beforeCumulative : row.cumulative;
  const known = attributes.every(value => value !== null);
  let values = known ? attributes : gains;
  if (known && plan.showClassBonuses) {
    values = classStats(plan.characterId, attributes, plan.modifierClassId || row.classId);
  }
  return { known, values, total: values.reduce((sum, value) => sum + value, 0),
    label: known ? (plan.showClassBonuses ? 'With class' : 'Base stats') : 'Growth gains' };
}

export function seedPlanSettings(config, seed) {
  const currentLevel = config.level + config.observations.length;
  const targetLevel = Math.min(99, Math.max(45, currentLevel + 1));
  // Keep the original seed and starting stats so recorded levels remain in the timeline.
  return { seed: '0x' + Number(seed).toString(16).padStart(8, '0'), targetLevel,
    selectedStep: Math.min(config.observations.length, targetLevel - config.level - 1) };
}

export function prepareSteps(plan) {
  const steps = [];
  let level = plan.level, classId = plan.classId, mountId = plan.mountId;
  for (let i = 0; level < plan.targetLevel; i++) {
    const step = plan.steps[i] || { kind: 'level', exams: 0 };
    const classChanged = Boolean(step.classEdited && step.classId !== classId);
    if (classChanged) {
      if (step.kind !== 'exam') {
        step.kind = 'exam'; step.classSkipAuto = true;
        delete step.completed; delete step.completedAt;
      }
      step.classSkip = true;
    } else {
      // Removing a class boundary only removes its automatically added skip.
      // An exam that the user explicitly skipped remains an exam.
      if (step.classSkipAuto) {
        step.kind = 'level';
        delete step.completed; delete step.completedAt;
      }
      delete step.classSkip; delete step.classSkipAuto;
    }
    if (step.classEdited) classId = step.classId;
    if (step.mountEdited) mountId = step.mountId;
    Object.assign(step, { classId, mountId: compatibleMount(classId, mountId) });
    steps.push(step);
    if (step.kind !== 'exam') level++;
  }
  plan.steps = steps;
  return steps;
}

// Rebuild the timeline from the plan's current starting settings and seed.
// Keep the same plan object and ID so party links and other plans are unaffected.
export function resetPlanSteps(plan) {
  plan.steps = [];
  plan.selectedStep = 0;
  delete plan.completed;
  prepareSteps(plan);
}

export function setPlanStepKind(plan, indexes, kind) {
  prepareSteps(plan);
  for (const index of new Set(indexes)) {
    const step = plan.steps[index];
    if (!step || step.classSkip) continue;
    if (step.kind !== kind) { delete step.completed; delete step.completedAt; }
    step.kind = kind;
  }
}

export function applyPlanClass(plan, classId, indexes = null) {
  if (indexes === null) {
    plan.classId = classId;
    plan.rates = null;
    plan.mountId = compatibleMount(classId, plan.mountId);
    for (const step of plan.steps || []) delete step.classEdited;
  } else {
    if (new Set(indexes).size === 1) {
      for (const step of plan.steps.slice(indexes[0] + 1)) delete step.classEdited;
    }
    for (const index of indexes) {
      const step = plan.steps[index];
      if (step.classId !== classId) { delete step.completed; delete step.completedAt; }
      Object.assign(step, { classId, classEdited: true });
    }
  }
}

export function applyPlanMount(plan, mountId, indexes = null) {
  if (indexes === null) {
    if (mountId && !compatibleMount(plan.classId, mountId)) throw new Error('This mount cannot be used by the selected class.');
    plan.mountId = mountId; plan.rates = null;
    clearFollowingMountEdits(plan, 0, plan.classId);
  } else {
    for (const index of indexes) {
      const step = plan.steps[index];
      if (mountId && !compatibleMount(step.classId, mountId)) throw new Error('This mount cannot be used by the selected class.');
    }
    if (new Set(indexes).size === 1) clearFollowingMountEdits(plan, indexes[0], plan.steps[indexes[0]].classId);
    for (const index of indexes) Object.assign(plan.steps[index], { mountId, mountEdited: true });
  }
}

function clearFollowingMountEdits(plan, start, classId) {
  const type = classesById.get(classId)?.mountType;
  for (const step of (plan.steps || []).slice(start)) {
    if (step.classEdited) classId = step.classId;
    const nextType = classesById.get(classId)?.mountType;
    if (nextType && nextType !== type) break;
    delete step.mountEdited;
  }
}

export async function simulatePlan(plan) {
  prepareSteps(plan);
  const result = await simulate({ ...plan, seed: Number(plan.seed) });
  let beforeLevel = plan.level, beforeStats = plan.stats, cumulative = Array(9).fill(0);
  for (const [i, row] of result.rows.entries()) {
    row.beforeLevel = beforeLevel;
    row.beforeStats = beforeStats.slice();
    row.beforeCumulative = cumulative.slice();
    if (row.kind === 'exam') {
      const preview = await simulate({ ...plan, seed: row.before, level: beforeLevel, stats: beforeStats,
        steps: [{ ...plan.steps[i], kind: 'level', exams: 0 }] });
      row.preview = preview.rows[0];
    } else cumulative = cumulative.map((value, stat) => value + row.gains[stat]);
    row.cumulative = cumulative.slice();
    beforeLevel = row.level;
    beforeStats = row.stats;
  }
  return result;
}
