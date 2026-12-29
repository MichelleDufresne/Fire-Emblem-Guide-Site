// Membership is independent of party links and the order of the master plan list.
export function planSections(state) {
  const sections = (state.planGroups ?? []).map(group => ({ ...group, plans: [] }));
  const ungrouped = { id: '', name: 'Ungrouped', plans: [] };
  const byId = new Map(sections.map(section => [section.id, section]));
  for (const plan of state.plans) (byId.get(plan.planGroupId) ?? ungrouped).plans.push(plan);
  return [...sections, ungrouped];
}

export function setPlanGroup(state, group, selectedIds) {
  const ids = new Set(selectedIds);
  const groups = state.planGroups ??= [];
  const current = groups.find(item => item.id === group.id);
  if (current) current.name = group.name;
  else groups.push(group);
  for (const plan of state.plans) {
    if (ids.has(plan.id)) plan.planGroupId = group.id;
    else if (plan.planGroupId === group.id) delete plan.planGroupId;
  }
}

export function removePlanGroup(state, id) {
  state.planGroups = state.planGroups.filter(group => group.id !== id);
  for (const plan of state.plans) if (plan.planGroupId === id) delete plan.planGroupId;
}

export function movePlans(state, ids, groupId) {
  if (groupId && !state.planGroups?.some(group => group.id === groupId)) return;
  const moving = new Set(ids);
  for (const plan of state.plans) {
    if (!moving.has(plan.id)) continue;
    if (groupId) plan.planGroupId = groupId;
    else delete plan.planGroupId;
  }
}

// Reorder only the slots occupied by this section. Hidden groups stay intact.
export function reorderPlans(state, groupId, orderedIds) {
  const belongs = plan => (plan.planGroupId || '') === groupId;
  const plans = new Map(state.plans.filter(belongs).map(plan => [plan.id, plan]));
  if (orderedIds.length !== plans.size || new Set(orderedIds).size !== plans.size ||
      orderedIds.some(id => !plans.has(id))) return;
  let index = 0;
  state.plans = state.plans.map(plan => belongs(plan) ? plans.get(orderedIds[index++]) : plan);
}
