const key = 'emblem-weave-sidebar-v1';

// The same plan can appear under a party and in its own group. Keep the
// highlighted copy with these device preferences, outside journal history.
export function createSidebarState(journal, storage = globalThis.localStorage) {
  let saved, previous;
  try {
    previous = storage.getItem(key);
    saved = JSON.parse(previous);
  } catch { /* Use the original layout if the preference is unavailable. */ }

  const parties = new Set(journal.lists.map(list => list.id));
  const sections = new Set(['lists', 'plans', 'group-', ...(journal.planGroups || []).map(group => 'group-' + group.id)]);
  const ids = (value, allowed, fallback = []) => new Set(
    Array.isArray(value) && value.every(id => typeof id === 'string')
      ? value.filter(id => allowed.has(id)) : fallback
  );
  const expandedParties = ids(saved?.expandedParties, parties, [journal.activeList]);
  const collapsedSections = ids(saved?.collapsedSections, sections);
  const planParty = saved?.planParty === null || parties.has(saved?.planParty) ? saved.planParty : journal.activeList;

  function persist(currentParty) {
    const next = JSON.stringify({
      expandedParties: [...expandedParties], collapsedSections: [...collapsedSections], planParty: currentParty
    });
    if (previous === next) return;
    try {
      storage.setItem(key, next);
      previous = next;
    } catch { /* Keep the current session usable even if storage is full. */ }
  }

  return { expandedParties, collapsedSections, planParty, persist };
}
