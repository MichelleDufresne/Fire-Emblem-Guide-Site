import { licenseSellers } from './licenses.js';

const position = value => Number.isFinite(value) && value >= 0 ? value : 0;

// Only keep IDs and UI values. Material records reference the entire map and
// need to be looked up again against the current route and source filters.
function selectionRef(selection) {
  if (!selection) return null;
  const { type, id, located, detailTop } = selection;
  return { type, id, located, detailTop };
}

export function createMapPanels(root, catalog, state, dedicated) {
  const search = root.querySelector('#map-search');
  const results = root.querySelector('.map-results');
  const details = root.querySelector('.map-details');
  const incomplete = root.querySelector('#map-unfinished');
  const selects = {
    part: '#map-part-filter', chapter: '#map-chapter-filter',
    mountType: '#map-mount-type', mountRarity: '#map-mount-rarity',
    source: '#map-material-source', materialType: '#map-material-category', start: '#map-supply-chapter'
  };
  if (!state.panels || typeof state.panels !== 'object' || Array.isArray(state.panels)) state.panels = {};
  const key = () => dedicated ? 'theodora-guide' : [state.route, state.view, state.tab,
    state.tab === 'quests' ? state.questTab : ''].join(':');

  function remember({ category, query, limit, mountBond, selected, camera }) {
    const values = {};
    for (const [name, selector] of Object.entries(selects)) values[name] = root.querySelector(selector).value;
    const selection = selectionRef(selected);
    if (selection && selected.parent) selection.parent = selectionRef(selected.parent);
    state.panels[key()] = {
      ...values, category, query, limit, mountBond, selected: selection, camera, incomplete: incomplete.checked,
      resultTop: results.scrollTop, detailTop: details.hidden ? 0 : details.scrollTop
    };
  }

  function validSelection(ref) {
    if (!ref || typeof ref.id !== 'string') return null;
    const { type, id } = ref;
    const pins = catalog.routes.get(state.route).pins;
    let valid = false;
    if (type === 'item') valid = catalog.items.has(id);
    if (type === 'quest') valid = catalog.quests.get(id)?.routes.includes(state.route);
    if (type === 'battle') valid = catalog.battles.has(id);
    if (type === 'place') valid = pins.some(pin => pin.id === id) || catalog.data.city.pins.some(pin => pin.id === id);
    if (type === 'license') valid = state.tab === 'licenses' && licenseSellers(catalog, state.route, 'all').some(s => s.pin.id === id);
    if (!valid) return null;
    return { type, id, located: ref.located, detailTop: position(ref.detailTop) };
  }

  function restore(override) {
    const saved = override ?? state.panels[key()] ?? {};
    const values = {};
    for (const [name, selector] of Object.entries(selects)) {
      const control = root.querySelector(selector);
      const fallback = name === 'mountType' || name === 'mountRarity' ? 'All' : 'all';
      control.value = typeof saved[name] === 'string' ? saved[name] : fallback;
      // Native selects clear their value when an option was removed in an update.
      if (!control.value) control.value = fallback;
      values[name] = control.value;
    }
    search.value = typeof saved.query === 'string' ? saved.query : '';
    incomplete.checked = saved.incomplete === true;
    const selected = validSelection(saved.selected);
    if (selected?.type === 'place') selected.parent = validSelection(saved.selected.parent);
    const camera = saved.camera;
    return {
      ...values, query: search.value, selected,
      camera: camera && [camera.x, camera.y, camera.scale].every(Number.isFinite) && camera.scale > 0 ? camera : null,
      category: ['Places', 'Dungeons', 'Materials', 'Mounts'].includes(saved.category) ? saved.category : 'All',
      limit: Number.isInteger(saved.limit) ? Math.max(80, Math.min(2000, saved.limit)) : 80,
      mountBond: [0, 1, 2, 3, 4].includes(saved.mountBond) ? saved.mountBond : 0,
      resultTop: position(saved.resultTop), detailTop: position(saved.detailTop)
    };
  }
  return { remember, restore };
}
