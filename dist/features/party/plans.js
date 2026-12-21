import { compatibleMount } from '../growth/mounts.js';
import { prepareSteps } from '../../plan-model.js';

// Explicit selections take precedence over the older character-only link.
export function linkedPlans(state, partyId) {
  const party = state.lists.find(list => list.id === partyId);
  if (!party) return [];
  const ids = Array.isArray(party.planIds) ? new Set(party.planIds) : new Set(
    state.plans.filter(plan => state.people.some(person => person.id === plan.personId && person.list === partyId)).map(plan => plan.id)
  );
  return state.plans.filter(plan => ids.has(plan.id));
}

export function setPartyPlanLinks(state, partyId, ids) {
  const party = state.lists.find(list => list.id === partyId);
  if (!party) return;
  const selected = new Set(ids);
  party.planIds = state.plans.filter(plan => selected.has(plan.id)).map(plan => plan.id);
}

export function linkPlanToParty(state, partyId, planId) {
  setPartyPlanLinks(state, partyId, [...linkedPlans(state, partyId).map(plan => plan.id), planId]);
}

// Use the same inheritance as the plan, without preparing or mutating it.
function* planSteps(plan) {
  // Older saved plans also follow the class/skip rule before being opened.
  plan = structuredClone(plan);
  prepareSteps(plan);
  let level = Number(plan.level), classId = plan.classId, mountId = plan.mountId;
  for (const [index, step] of (plan.steps || []).entries()) {
    if (level >= plan.targetLevel) break;
    const fromClassId = classId;
    if (step.classEdited) classId = step.classId;
    if (step.mountEdited) mountId = step.mountId;
    yield { index, level, kind: step.kind, classId, fromClassId,
      classChanged: classId !== fromClassId, mountId: compatibleMount(classId, mountId), completed: step.completed === true };
    if (step.kind !== 'exam') level++;
  }
}

export function planActionWindow(groups) {
  const actions = groups.flatMap(group => group.actions.map(action => ({ ...action, level: group.level })));
  const currentIndex = actions.findIndex(action => action.steps.some(step => !step.completed));
  if (currentIndex < 0) return { previous: actions.at(-1) || null, current: null, next: null, finished: actions.length > 0 };
  return {
    previous: actions[currentIndex - 1] || null,
    current: actions[currentIndex],
    next: actions.slice(currentIndex + 1).find(action => action.steps.some(step => !step.completed)) || null,
    finished: false
  };
}

export function planSkipGroups(plan) {
  const groups = [];
  for (const step of planSteps(plan)) {
    if (step.kind === 'exam') {
      let group = groups.at(-1);
      if (!group || group.level !== step.level) groups.push(group = { level: step.level, steps: [], completed: 0 });
      const { index, classId, mountId, completed } = step;
      group.steps.push({ index, classId, mountId, completed });
      if (completed) group.completed++;
    }
  }
  return groups;
}

// Consecutive skips can share a card, but never cross a class/mount change.
// Keep real step indexes internally so completion and navigation remain exact.
export function planActionGroups(plan) {
  const groups = [];
  for (const step of planSteps(plan)) {
    const skip = step.kind === 'exam';
    if (!skip && !step.classChanged) continue;
    let group = groups.at(-1);
    if (!group || group.level !== step.level) groups.push(group = { level: step.level, actions: [], total: 0, completed: 0, skips: 0, classChanges: 0 });
    let action = group.actions.at(-1);
    if (!skip || step.classChanged || !action || action.kind !== 'skip' || action.classId !== step.classId || action.mountId !== step.mountId || action.steps.at(-1).index + 1 !== step.index) {
      action = { kind: skip ? 'skip' : 'class', classId: step.classId, mountId: step.mountId,
        fromClassId: step.classChanged ? step.fromClassId : null, steps: [] };
      group.actions.push(action);
    }
    action.steps.push({ index: step.index, completed: step.completed });
    group.total++;
    if (step.completed) group.completed++;
    if (skip) group.skips++;
    if (step.classChanged) group.classChanges++;
  }
  return groups;
}

export function partyPlanGroups(state, partyId) {
  const characters = new Map();
  for (const plan of linkedPlans(state, partyId)) {
    if (!characters.has(plan.characterId)) characters.set(plan.characterId, { characterId: plan.characterId, plans: [] });
    const groups = planActionGroups(plan);
    characters.get(plan.characterId).plans.push({ plan, groups,
      skips: groups.reduce((sum, group) => sum + group.skips, 0),
      classChanges: groups.reduce((sum, group) => sum + group.classChanges, 0),
      total: groups.reduce((sum, group) => sum + group.total, 0),
      completed: groups.reduce((sum, group) => sum + group.completed, 0) });
  }
  return [...characters.values()];
}
