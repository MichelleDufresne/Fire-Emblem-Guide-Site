import { loadCatalog, questMatchesChapter, routeChapters, escape, matchesSearch, byName, placeOrder, questOrder, mapHighlights } from './catalog.js';
import { createMapStore } from './store.js';
import { createMapCanvas } from './canvas.js';
import * as view from './view.js';
import { mountRecord } from '../mounts/catalog.js';
import { licenseSellers, earliestLicenseChapter, availableLicenseSellers, licenseControls, licenseResults, licenseSummary, licenseSellerDetails, licenseMapBadges } from './licenses.js';

export async function mountMap(root, destination = {}) {
  const catalog = await loadCatalog();
  if (!root.isConnected) return () => {};
  const { data, items, quests, battles, routes } = catalog;
  const store = createMapStore(), state = store.state;
  if (state.licenseModeVersion !== 2) { state.licenseItem = 'all'; state.licenseModeVersion = 2; }
  state.licenseItem = ['all', ...data.licenses.items].includes(state.licenseItem) ? state.licenseItem : 'all';
  state.licenseChapters ||= {};
  const requestedQuest = quests.get(destination.quest);
  if (requestedQuest?.recruit) {
    Object.assign(state, { route: 'salvation', view: 'world', tab: 'quests', questTab: 'side' });
  } else if (routes.has(destination.licenses)) {
    Object.assign(state, { route: destination.licenses, view: 'world', tab: 'licenses', licenseItem: 'all' });
    const guide = data.licenses.routes[state.route];
    state.licenseChapters[state.route + ':all'] = guide?.turns[destination.chapter - 1] != null ? String(destination.chapter) : 'all';
  }
  let category = 'All', query = '', selected = null, part = 'all', chapter = 'all', limit = 80, searchTimer, mountBond = 0, mountType = 'All', mountRarity = 'All';
  root.innerHTML = view.layout(data);
  const stage = root.querySelector('.map-stage');
  const results = root.querySelector('.map-results');
  const details = root.querySelector('.map-details');
  const unfinished = root.querySelector('#map-unfinished');
  const tracker = root.querySelector('.map-tracker');
  const cameraKey = () => state.view === 'capital' ? 'capital' : state.route;
  const pins = () => state.view === 'capital' ? data.city.pins : routes.get(state.route).pins;
  const licenseKey = () => `${state.route}:${state.licenseItem}`;
  const purchaseChapter = () => state.licenseChapters[licenseKey()] ?? 'all';
  const purchaseLocations = () => availableLicenseSellers(catalog, state.route, state.licenseItem, purchaseChapter(), query);
  const canvas = createMapCanvas(stage, data.types, pin => show(state.tab === 'licenses' && licenseSellers(catalog, state.route, 'all').some(seller => seller.pin.id === pin.id) ? 'license' : 'place', pin.id), camera => { state.camera[cameraKey()] = camera; store.scheduleCameraSave(); });

  function updateCanvas(visiblePins = pins()) {
    const tracked = state.tracked?.route === state.route ? quests.get(state.tracked.id) : null;
    const filtering = state.tab === 'places' && (query || category !== 'All');
    const questIds = state.tab === 'quests' && state.questTab === 'side' && !selected ? new Set(data.quests.filter(q => q.routes.includes(state.route) && questMatchesChapter(q, part, chapter) && matchesSearch(`${q.name} ${q.client} ${q.objective} ${q.delivery.map(id => items.get(id)?.name || '').join(' ')}`, query) && (!unfinished.checked || !store.completed.has(`${state.route}:quest:${q.id}`))).map(q => q.id)) : new Set();
    const licenses = state.tab === 'licenses';
    const highlights = mapHighlights(pins(), { selected: licenses ? null : selected, tracked: licenses ? null : tracked, quests, questIds, matches: licenses ? new Set(purchaseLocations().map(seller => seller.pin.id)) : filtering && !selected ? new Set(visiblePins.map(pin => pin.id)) : null });
    canvas.update(pins(), ['place', 'license'].includes(selected?.type) ? selected.id : null, store.visited, highlights, licenses ? licenseMapBadges(purchaseLocations()) : new Map());
    const entry = licenses ? state.licenseItem === 'all' ? { name: 'All three licenses' } : items.get(state.licenseItem) : selected?.type === 'quest' ? quests.get(selected.id) : selected?.type === 'item' ? items.get(selected.id) : tracked;
    tracker.hidden = !entry;
    if (entry) {
      const item = licenses || selected?.type === 'item', isTracked = !item && tracked?.id === entry.id;
      tracker.classList.toggle('item', item);
      tracker.innerHTML = `<div class="map-tracker-info"><span>${licenses ? `PURCHASE LOCATIONS${purchaseChapter() === 'all' ? '' : ' · CH. ' + purchaseChapter()}` : item ? 'ITEM LOCATIONS' : isTracked ? 'TRACKED QUEST' : 'QUEST DESTINATIONS'}</span><strong>${escape(entry.name)}</strong><small>${item ? '' : '<i class="map-legend-quest">!</i> Destination'}<i class="map-legend-source"></i> ${licenses ? state.view === 'capital' ? 'World-map sellers · switch to World map to see highlights' : `${purchaseLocations().length} locations highlighted` : 'Item source'}</small></div>${isTracked ? `<button data-map-track="${escape(entry.id)}" aria-label="Stop tracking">×</button>` : ''}`;
    }
  }

  function renderList(reset = false) {
    clearTimeout(searchTimer);
    const position = reset ? 0 : results.scrollTop;
    const q = query.toLowerCase();
    let html = '', count = 0, unit, visiblePins = pins();
    if (state.tab === 'licenses') {
      const sellers = purchaseLocations();
      count = sellers.length; unit = 'locations';
      html = licenseSummary(catalog, state.route, state.licenseItem, purchaseChapter(), query) + licenseResults(sellers, purchaseChapter(), selected?.id);
      if (!sellers.length) html += '<p class="map-empty">No sellers match these filters.</p>';
    } else if (state.tab === 'places') {
      visiblePins = pins().filter(pin => (category === 'All' || data.types[pin.type].category === category) && (!unfinished.checked || !store.visited.has(pin.id)) && matchesSearch(pin.search, q)).sort(placeOrder);
      count = visiblePins.length; unit = 'places';
      html = view.groupedResults(visiblePins.slice(0, limit), pin => data.types[pin.type].name, pin => view.placeResult(pin, data, store.visited.has(pin.id), selected?.id === pin.id, !!state.notes[pin.id]));
      if (q && category === 'All') {
        const found = data.items.filter(item => matchesSearch(item.name, q) && catalog.locations.get(state.route).has(item.id)).sort(byName);
        html = view.groupedResults(found.slice(0, 8), () => 'Matching items', item => view.itemResult(item, selected?.id === item.id, catalog.locations.get(state.route).get(item.id).length)) + (found.length > 8 ? '<button class="map-load-more" data-map-tab="items">All matching items →</button>' : '') + html;
      }
    } else if (state.tab === 'items') {
      const found = data.items.filter(item => (category === 'All' || category === 'Mounts' && item.category === 'Mounts' && (mountType === 'All' || mountRecord(item.id)?.type === mountType) && (mountRarity === 'All' || mountRecord(item.id)?.rarity === mountRarity) || category === 'Materials' && item.material) && matchesSearch(item.search, q)).sort((a, b) => Number(catalog.locations.get(state.route).has(b.id)) - Number(catalog.locations.get(state.route).has(a.id)) || a.category.localeCompare(b.category) || byName(a, b));
      count = found.length; unit = 'items';
      html = view.groupedResults(found.slice(0, limit), item => mountRecord(item.id)?.type || item.category, item => view.itemResult(item, selected?.id === item.id, catalog.locations.get(state.route).get(item.id)?.length || 0));
      if (selected?.type === 'item') visiblePins = pins().filter(pin => pin.items.includes(selected.id));
    } else if (state.questTab === 'main') {
      const chapters = routeChapters(data, state.route).filter(c => (part === 'all' || c.part === Number(part)) && (chapter === 'all' || c.chapter === Number(chapter)));
      html = view.chapterResults(chapters, catalog, state.route, store.completed, q, unfinished.checked);
      count = chapters.flatMap(c => c.battles).filter(id => battles.get(id).name.toLowerCase().includes(q) && (!unfinished.checked || !store.completed.has(`${state.route}:battle:${id}`))).length;
      unit = 'battles';
    } else {
      const found = data.quests.filter(quest => quest.routes.includes(state.route) && questMatchesChapter(quest, part, chapter) && matchesSearch(`${quest.name} ${quest.client} ${quest.objective} ${quest.delivery.map(id => items.get(id)?.name || '').join(' ')}`, q) && (!unfinished.checked || !store.completed.has(`${state.route}:quest:${quest.id}`))).sort(questOrder);
      count = found.length; unit = 'quests';
      html = view.groupedResults(found.slice(0, limit), quest => quest.start ? `Part ${quest.part} · Chapter ${quest.start}` : `Part ${quest.part} · Ongoing`, quest => view.questResult(quest, store.completed.has(`${state.route}:quest:${quest.id}`), selected?.id === quest.id));
      const shownIds = new Set(found.map(quest => quest.id));
      visiblePins = pins().filter(pin => pin.quests.some(id => shownIds.has(id)));
    }
    root.querySelector('#map-count').textContent = `${count} ${count === 1 ? unit.slice(0, -1) : unit}`;
    results.innerHTML = html || (state.tab === 'places' && category === 'Mounts' && state.view === 'world' && !['kai', 'salvation'].includes(state.route) ? '<div class="map-empty">No capture locations on this route.<div class="map-empty-routes"><button data-map-route="kai">Cai</button><button data-map-route="salvation">Part III</button></div></div>' : '<p class="map-empty">No matching entries</p>');
    if (count > limit && !(state.tab === 'quests' && state.questTab === 'main')) results.insertAdjacentHTML('beforeend', '<button class="map-load-more" data-map-more>Show more</button>');
    results.scrollTop = position;
    root.querySelector('.map-categories').hidden = ['quests', 'licenses'].includes(state.tab);
    const licenseFilters = root.querySelector('.map-license-filters');
    licenseFilters.hidden = state.tab !== 'licenses';
    if (!licenseFilters.hidden) licenseFilters.innerHTML = licenseControls(catalog, state.route, state.licenseItem, purchaseChapter());
    root.querySelector('#map-search').placeholder = state.tab === 'licenses' ? 'Search purchase locations' : 'Search the atlas';
    root.querySelector('.map-mount-filters').hidden = !(state.tab === 'items' && category === 'Mounts');
    root.querySelector('.map-quest-filters').hidden = state.tab !== 'quests';
    root.querySelector('.map-list-heading label').hidden = ['items', 'licenses'].includes(state.tab);
    root.querySelector('[data-map-status-label]').textContent = state.tab === 'places' ? 'Unvisited' : 'Incomplete';
    root.querySelectorAll('[data-map-tab]').forEach(button => { const active = button.dataset.mapTab === state.tab; button.classList.toggle('active', active); button.setAttribute('aria-selected', active); });
    root.querySelectorAll('[data-map-category]').forEach(button => {
      button.classList.toggle('active', button.dataset.mapCategory === category);
      button.hidden = state.tab === 'items' && !['All', 'Materials', 'Mounts'].includes(button.dataset.mapCategory);
    });
    root.querySelectorAll('[data-map-quest-tab]').forEach(button => button.classList.toggle('active', button.dataset.mapQuestTab === state.questTab));
    updateCanvas(visiblePins);
  }

  function show(type, id, preserveScroll = false) {
    const scroll = preserveScroll ? details.scrollTop : 0;
    selected = { type, id };
    details.hidden = false;
    if (type === 'place') {
      const pin = [...routes.get(state.route).pins, ...data.city.pins].find(pin => pin.id === id);
      details.innerHTML = view.placeDetails(pin, catalog, store, state.route);
      details.querySelector('#map-note').oninput = event => { state.notes[id] = event.target.value; store.scheduleSave(`note:${id}`); };
    } else if (type === 'license') details.innerHTML = licenseSellerDetails(licenseSellers(catalog, state.route, 'all').find(seller => seller.pin.id === id), catalog);
    else if (type === 'item') details.innerHTML = view.itemDetails(items.get(id), catalog, state.route, { bond: mountBond });
    else if (type === 'quest') details.innerHTML = view.questDetails(quests.get(id), catalog, store, state.route);
    else details.innerHTML = view.battleDetails(battles.get(id), catalog, store, state.route);
    details.scrollTop = scroll;
    renderList();
  }

  function setMap() {
    selected = null; details.hidden = true;
    root.querySelectorAll('[data-map-route]').forEach(button => button.classList.toggle('active', button.dataset.mapRoute === state.route));
    root.querySelectorAll('[data-map-view]').forEach(button => button.classList.toggle('active', button.dataset.mapView === state.view));
    const size = state.view === 'capital' ? data.city : data;
    canvas.setMap(state.route, state.view, [size.width, size.height], state.camera[cameraKey()]);
    renderList(true); store.save();
  }

  function selectPurchaseChapter(value) {
    state.licenseChapters[licenseKey()] = value;
    selected = null; details.hidden = true;
    renderList(true); store.save();
  }

  root.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset;
    if (action.mapLicensePlace) { show('license', action.mapLicensePlace); return; }
    if (action.mapLicenseChapter) { selectPurchaseChapter(action.mapLicenseChapter); return; }
    if ('mapLicenseEarliest' in action) { selectPurchaseChapter(String(earliestLicenseChapter(catalog, state.route, state.licenseItem) ?? 'all')); return; }
    if ('mapLicenseAll' in action) { selectPurchaseChapter('all'); return; }
    if ('mapMountBond' in action && selected?.type === 'item' && mountRecord(selected.id)) {
      mountBond = Math.max(0, Math.min(4, Number(action.mapMountBond) || 0));
      const scroll = details.scrollTop;
      details.innerHTML = view.itemDetails(items.get(selected.id), catalog, state.route, { bond: mountBond });
      details.scrollTop = scroll;
      details.querySelector(`[data-map-mount-bond="${mountBond}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (action.mapItemRoute) { state.camera[cameraKey()] = canvas.camera(); state.route = action.mapItemRoute; state.view = 'world'; setMap(); show('item', action.mapSourceItem); return; }
    if (action.mapRoute || action.mapView) {
      state.camera[cameraKey()] = canvas.camera();
      if (action.mapRoute) { state.route = action.mapRoute; if (state.tab === 'licenses') state.view = 'world'; }
      if (action.mapView) state.view = action.mapView;
      setMap(); return;
    }
    if (action.mapTab === 'licenses' && state.view === 'capital') {
      state.camera[cameraKey()] = canvas.camera();
      state.view = 'world';
      setMap();
    }
    if (action.mapTab) { state.tab = action.mapTab; category = 'All'; limit = 80; if (state.tab === 'licenses' || selected?.type === 'license') { selected = null; details.hidden = true; query = ''; root.querySelector('#map-search').value = ''; } renderList(true); store.save(); return; }
    if (action.mapQuestTab) { state.questTab = action.mapQuestTab; renderList(true); store.save(); return; }
    if (action.mapCategory) { category = action.mapCategory; limit = 80; renderList(true); return; }
    if (action.mapPlace) { show('place', action.mapPlace); return; }
    if (action.mapItem) { show('item', action.mapItem); return; }
    if (action.mapQuest) { show('quest', action.mapQuest); return; }
    if (action.mapBattle) { show('battle', action.mapBattle); return; }
    if (action.mapZoom) { canvas.zoom(Number(action.mapZoom) > 0 ? 1.3 : 1 / 1.3); return; }
    if ('mapFit' in action) { canvas.fit(); return; }
    if ('mapNative' in action) { canvas.native(); return; }
    if ('mapClose' in action) { selected = null; details.hidden = true; renderList(); return; }
    if ('mapMore' in action) { limit += 80; renderList(); return; }
    if (action.mapVisited) { store.toggle(store.visited, action.mapVisited); show('place', action.mapVisited, true); return; }
    if (action.mapComplete) { store.toggle(store.completed, `${state.route}:${action.mapComplete}`); show(selected.type, selected.id, true); return; }
    if (action.mapTrack) {
      state.tracked = state.tracked?.id === action.mapTrack && state.tracked?.route === state.route ? null : { id: action.mapTrack, route: state.route };
      store.save();
      if (selected?.type === 'quest') show('quest', selected.id, true); else renderList();
    }
  };
  root.onchange = event => {
    if (event.target.id === 'map-license-type' && ['all', ...data.licenses.items].includes(event.target.value)) {
      state.licenseItem = event.target.value;
      selectPurchaseChapter(purchaseChapter());
    } else if (event.target.id === 'map-license-chapter') selectPurchaseChapter(event.target.value);
  };
  root.querySelector('#map-search').oninput = event => { query = event.target.value.trim(); limit = 80; selected = null; details.hidden = true; clearTimeout(searchTimer); searchTimer = setTimeout(() => renderList(true), 90); };
  root.querySelector('#map-part-filter').onchange = event => { part = event.target.value; renderList(true); };
  root.querySelector('#map-chapter-filter').onchange = event => { chapter = event.target.value; renderList(true); };
  root.querySelector('#map-mount-type').onchange = event => { mountType = event.target.value; renderList(true); };
  root.querySelector('#map-mount-rarity').onchange = event => { mountRarity = event.target.value; renderList(true); };
  unfinished.onchange = () => renderList(true);
  const flush = () => store.save();
  store.onRestore = () => { if (selected) show(selected.type, selected.id, true); else renderList(); };
  window.addEventListener('pagehide', flush);
  window.addEventListener('flush-map', flush);
  setMap();
  if (requestedQuest?.recruit) show('quest',requestedQuest.id);
  return () => { clearTimeout(searchTimer); canvas.destroy(); store.destroy(); window.removeEventListener('pagehide', flush); window.removeEventListener('flush-map', flush); };
}
