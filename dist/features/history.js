export function createHistory(limit = 100) {
  const domains = new Map(), listeners = new Set();
  const undoStack = [], redoStack = [];
  let serial = 0, restoring = false;
  const clone = value => structuredClone(value);
  const emit = () => listeners.forEach(listener => listener());
  function register(id, initial, apply) {
    if (domains.has(id)) throw new Error(`History domain already registered: ${id}`);
    domains.set(id, { current: clone(initial), apply });
  }
  function record(id, value, { label = 'Edit', mergeKey = '', time = Date.now() } = {}) {
    if (restoring) return;
    const domain = domains.get(id);
    if (!domain) return;
    const next = clone(value);
    if (JSON.stringify(domain.current) === JSON.stringify(next)) return;
    const last = undoStack.at(-1);
    if (mergeKey && last?.domain === id && last.mergeKey === mergeKey && time - last.time < 1000 && !redoStack.length) {
      last.after = next; last.time = time;
      if (JSON.stringify(last.before) === JSON.stringify(next)) undoStack.pop();
    } else {
      undoStack.push({ id: ++serial, domain: id, before: domain.current, after: next, label, mergeKey, time });
      if (undoStack.length > limit) undoStack.shift();
    }
    domain.current = next;
    redoStack.length = 0;
    emit();
  }
  function move(from, to, field) {
    const entry = from.at(-1);
    if (!entry) return false;
    const domain = domains.get(entry.domain);
    restoring = true;
    try {
      domain.apply(clone(entry[field]));
      domain.current = clone(entry[field]);
      from.pop(); to.push(entry); entry.mergeKey = '';
    } finally { restoring = false; }
    emit();
    return true;
  }
  return {
    register, record,
    has: id => domains.has(id),
    undo: () => move(undoStack, redoStack, 'before'),
    redo: () => move(redoStack, undoStack, 'after'),
    breakMerge: () => { if (undoStack.length) undoStack.at(-1).mergeKey = ''; },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    get status() { return { undo: undoStack.at(-1)?.label, redo: redoStack.at(-1)?.label, id: undoStack.at(-1)?.id }; }
  };
}

export const history = createHistory();

export function journalSnapshot(state) {
  const data = structuredClone(Object.fromEntries(['lists', 'people', 'groups', 'entries', 'plans', 'planGroups', 'growth', 'colorCursor', 'licenseSupply'].filter(key => key in state).map(key => [key, state[key]])));
  for (const plan of data.plans || []) {
    for (const key of ['selectedStep', 'showRng', 'showStats', 'showClassBonuses', 'modifierClassId']) delete plan[key];
    for (const step of plan.steps || []) delete step.expanded;
  }
  return data;
}

export function restoreJournal(state, snapshot) {
  const ui = new Map((state.plans || []).map(plan => [plan.id, {
    selectedStep: plan.selectedStep, showRng: plan.showRng, showStats: plan.showStats,
    showClassBonuses: plan.showClassBonuses, modifierClassId: plan.modifierClassId,
    expanded: (plan.steps || []).map(step => step.expanded)
  }]));
  Object.assign(state, structuredClone(snapshot));
  if (!('planGroups' in snapshot)) delete state.planGroups;
  if (!('licenseSupply' in snapshot)) delete state.licenseSupply;
  if (!('colorCursor' in snapshot)) delete state.colorCursor;
  for (const plan of state.plans || []) {
    const { expanded = [], ...view } = ui.get(plan.id) || { selectedStep: 0, showRng: false, showStats: false, showClassBonuses: false, modifierClassId: '' };
    Object.assign(plan, view);
    plan.selectedStep = Math.min(plan.selectedStep || 0, Math.max(0, plan.steps.length - 1));
    plan.steps.forEach((step, index) => { step.expanded = !!expanded[index]; });
  }
  if (!state.lists.some(list => list.id === state.activeList)) state.activeList = state.lists[0]?.id;
  if (!state.plans.some(plan => plan.id === state.activePlan)) state.activePlan = state.plans[0]?.id;
  if (state.page === 'plan' && !state.activePlan) state.page = 'party';
}
