import { loadCatalog, questMatchesChapter, routeChapters, escape, matchesSearch, byName, placeOrder, questOrder, mapHighlights } from './catalog.js';
import { createMapStore } from './store.js';
import { createMapPanels } from './panels.js';
import { createMapCanvas } from './canvas.js';
import * as view from './view.js';
import { mountRecord } from '../mounts/catalog.js';
import { playCue, reveal } from '../feedback.js';
import { findMaterials, materialGuide, sourcePins, isSupply } from './materials.js';
import { licenseSellers, earliestLicenseChapter, availableLicenseSellers, licenseControls, licenseResults, licenseSummary, licenseSellerDetails, licenseMapBadges } from './licenses.js';

export async function mountMap(root, destination = {}) {
  const catalog = await loadCatalog();
  if (!root.isConnected) return () => {};
  const { data, items, quests, battles, routes } = catalog;
  const dedicated = destination.supplies === true;
  const store = createMapStore({ supplies: dedicated }), state = store.state;
  if (!routes.has(state.route)) state.route = 'leda';
  if (!['world', 'capital'].includes(state.view)) state.view = 'world';
  if (!['places', 'items', 'quests', 'licenses', 'materials', 'supplies'].includes(state.tab)) state.tab = 'places';
  if (!['side', 'main'].includes(state.questTab)) state.questTab = 'side';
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
  root.innerHTML = view.layout(data, dedicated);
  if (dedicated) root.querySelector('.map-routes').hidden = true;
  const panels = createMapPanels(root, catalog, state, dedicated);
  let restoring = false, disposed = false;
  function rememberPanel() {
    if (restoring || disposed) return;
    panels.remember({ category, query, limit, mountBond, selected, camera: canvas.camera() });
    store.scheduleViewSave();
  }
  const stage = root.querySelector('.map-stage');
  const results = root.querySelector('.map-results');
  const details = root.querySelector('.map-details');
  const unfinished = root.querySelector('#map-unfinished');
  const tracker = root.querySelector('.map-tracker');
  const sourceFilter = root.querySelector('#map-material-source');
  const typeFilter = root.querySelector('#map-material-category');
  const startFilter = root.querySelector('#map-supply-chapter');
  const guideOpen = () => state.tab === 'materials' || state.tab === 'supplies';
  const worldPins = () => routes.get(state.route).pins;
  let materialRows = [];
  function materialFor(type, id) {
    const quest = type === 'quest' && quests.get(id);
    const itemId = type === 'item' ? id : isSupply(quest) && state.route === 'theodora' ? quest.delivery[0] : null;
    if (!items.get(itemId)?.material) return null;
    return materialRows.find(row => row.item.id === itemId) || materialGuide(catalog, state.route).get(itemId);
  }
  const cameraKey = () => dedicated ? 'theodora-guide' : state.view === 'capital' ? 'capital' : state.route;
  const pins = () => state.view === 'capital' ? data.city.pins : routes.get(state.route).pins;
  const licenseKey = () => `${state.route}:${state.licenseItem}`;
  const purchaseChapter = () => state.licenseChapters[licenseKey()] ?? 'all';
  const purchaseLocations = () => availableLicenseSellers(catalog, state.route, state.licenseItem, purchaseChapter(), query);
  const canvas = createMapCanvas(stage, data.types, pin => {
    const seller = state.tab === 'licenses' && licenseSellers(catalog, state.route, 'all').some(entry => entry.pin.id === pin.id);
    playCue('open');
    show(seller ? 'license' : 'place', pin.id);
  }, camera => { state.camera[cameraKey()] = camera; rememberPanel(); });

  function updateCanvas(visiblePins = pins()) {
    const tracked = state.tracked?.route === state.route ? quests.get(state.tracked.id) : null;
    const selection = selected?.parent || selected;
    const trackingSupply = isSupply(tracked) && !['item', 'quest'].includes(selection?.type);
    const guideFiltered = guideOpen() && !selected && (query || sourceFilter.value !== 'all' ||
      (state.tab === 'supplies' ? startFilter.value !== 'all' || unfinished.checked : typeFilter.value !== 'all'));
    const trackInResults = trackingSupply && materialRows.length === 1 && materialRows[0].quest?.id === tracked.id;
    const material = selection?.material || (trackingSupply && (!guideFiltered || trackInResults) ? materialFor('quest', tracked.id) : null);
    if (state.tab !== 'licenses' && state.view === 'world' && (material || guideFiltered)) {
      const matched = sourcePins(material ? [material] : materialRows);
      const highlights = new Map([...matched].map(id => [id, selection?.type === 'item' ? 'item' : 'source']));
      const focus = selected?.type === 'place' ? selected.id : selected?.located;
      canvas.update(pins(), focus, store.visited, highlights, undefined, guideOpen() && matched.size > 0);
      const task = selection?.type === 'quest' || trackingSupply ? material?.quest : null;
      const isTracked = task && task.id === tracked?.id;
      const single = material || (materialRows.length === 1 && materialRows[0]);
      const title = single ? escape(single.item.name) + (task ? ' ×' + task.quantity : '') :
        `${materialRows.length} ${state.tab === 'supplies' ? 'requests' : 'materials'}`;
      tracker.hidden = !material && !matched.size;
      tracker.classList.toggle('item', true);
      tracker.innerHTML = `<div class="map-tracker-info"><span>${isTracked ? 'TRACKED SUPPLIES' : 'MATERIAL SOURCES'}</span><strong>${title}</strong>
        <small><i class="map-legend-source"></i>${matched.size} location${matched.size === 1 ? '' : 's'}</small></div>
        ${matched.size ? `<button class="map-fit-sources" data-map-fit-sources>${matched.size === 1 ? 'Locate' : 'Fit all'}</button>` : ''}
        ${isTracked ? `<button data-map-track="${escape(task.id)}" aria-label="Stop tracking">×</button>` : ''}`;
      return;
    }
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
    const supplies = state.tab === 'supplies';
    materialRows = [];
    if (guideOpen()) {
      materialRows = findMaterials(catalog, state.route, {
        supplies, query, source: sourceFilter.value || 'all', category: typeFilter.value || 'all',
        chapter: startFilter.value || 'all', completed: unfinished.checked ? store.completed : null
      });
      count = materialRows.length; unit = supplies ? 'requests' : 'materials';
      html = view.materialResults(materialRows, supplies, selected?.parent || selected, store.completed);
      if (!html) html = '<p class="map-empty">No matches. Try another source or clear the filters.</p>';
    } else if (state.tab === 'licenses') {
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
        html = view.groupedResults(found.slice(0, 8), () => 'Matching items', item => view.itemResult(item, selected?.id === item.id, catalog.locations.get(state.route).get(item.id).length)) + (found.length > 8 ? '<button class="map-load-more" data-map-tab="items" data-map-carry-search>All matching items →</button>' : '') + html;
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
    if (!guideOpen() && count > limit && !(state.tab === 'quests' && state.questTab === 'main')) results.insertAdjacentHTML('beforeend', '<button class="map-load-more" data-map-more>Show more</button>');
    root.querySelector('.map-categories').hidden = guideOpen() || ['quests', 'licenses'].includes(state.tab);
    root.querySelector('.map-material-filters').hidden = !guideOpen();
    typeFilter.hidden = supplies;
    startFilter.hidden = !supplies;
    const summary = root.querySelector('.map-supply-summary');
    summary.hidden = !supplies;
    if (supplies) summary.innerHTML = view.supplySummary(catalog, store.completed, dedicated);
    const licenseFilters = root.querySelector('.map-license-filters');
    licenseFilters.hidden = state.tab !== 'licenses';
    if (!licenseFilters.hidden) licenseFilters.innerHTML = licenseControls(catalog, state.route, state.licenseItem, purchaseChapter());
    root.querySelector('#map-search').placeholder = guideOpen() ? 'Find a material or place' : state.tab === 'licenses' ? 'Search purchase locations' : 'Search the atlas';
    root.querySelector('.map-mount-filters').hidden = !(state.tab === 'items' && category === 'Mounts');
    root.querySelector('.map-quest-filters').hidden = state.tab !== 'quests';
    root.querySelector('.map-list-heading label').hidden = ['items', 'licenses', 'materials'].includes(state.tab);
    root.querySelector('[data-map-status-label]').textContent = state.tab === 'places' ? 'Unvisited' : 'Incomplete';
    root.querySelectorAll('[data-map-tab]').forEach(button => { const active = button.dataset.mapTab === state.tab; button.classList.toggle('active', active); button.setAttribute('aria-selected', active); });
    root.querySelectorAll('[data-map-category]').forEach(button => {
      button.classList.toggle('active', button.dataset.mapCategory === category);
      button.hidden = state.tab === 'items' && !['All', 'Materials', 'Mounts'].includes(button.dataset.mapCategory);
    });
    root.querySelectorAll('[data-map-quest-tab]').forEach(button => button.classList.toggle('active', button.dataset.mapQuestTab === state.questTab));
    results.scrollTop = position;
    updateCanvas(visiblePins);
    rememberPanel();
  }

  function show(type, id, preserveScroll = false, saved = null) {
    const scroll = saved?.detailTop ?? (preserveScroll ? details.scrollTop : 0);
    const previous = selected;
    selected = { type, id, material: materialFor(type, id) };
    const located = saved?.located ?? (preserveScroll ? previous?.located : null);
    if (located && selected.material?.sources.some(s => s.pin.id === located)) selected.located = located;
    details.hidden = false;
    if (type === 'place') {
      const pin = [...routes.get(state.route).pins, ...data.city.pins].find(pin => pin.id === id);
      const parent = previous?.parent || previous;
      if (parent?.material?.sources.some(source => source.pin.id === id)) {
        selected.parent = previous.parent || { ...parent, detailTop: details.scrollTop };
      }
      const back = selected.parent ? `<button class="map-source-back" data-map-back>‹ ${escape(parent.material.item.name)} · Locations</button>` : '';
      details.innerHTML = back + view.placeDetails(pin, catalog, store, state.route);
      details.querySelector('#map-note').oninput = event => { state.notes[id] = event.target.value; store.scheduleSave(`note:${id}`); };
    } else if (type === 'license') details.innerHTML = licenseSellerDetails(licenseSellers(catalog, state.route, 'all').find(seller => seller.pin.id === id), catalog);
    else if (type === 'item') details.innerHTML = view.itemDetails(items.get(id), catalog, state.route, { bond: mountBond, material: selected.material, fixedRoute: dedicated });
    else if (type === 'quest') details.innerHTML = view.questDetails(quests.get(id), catalog, store, state.route, selected.material);
    else details.innerHTML = view.battleDetails(battles.get(id), catalog, store, state.route);
    if (selected.located) markLocated();
    details.scrollTop = scroll;
    renderList();
    if (!preserveScroll && !restoring) reveal(details, 12, 0);
  }

  function markLocated() {
    details.querySelectorAll('[data-map-locate]').forEach(control =>
      control.classList.toggle('active', control.dataset.mapLocate === selected?.located));
  }

  function setMap(changes = {}, override, initial = false) {
    const oldCamera = cameraKey();
    if (!initial) {
      rememberPanel();
      state.camera[oldCamera] = canvas.camera();
    }
    restoring = true;
    if (changes.view === 'capital' && state.view === 'world') state.worldTab = state.tab;
    Object.assign(state, changes);
    if (guideOpen() && state.view === 'capital') state.tab = 'places';
    if (state.tab === 'supplies' && state.route !== 'theodora') state.tab = 'materials';
    selected = null; details.hidden = true;
    const firstVisit = dedicated && initial && !state.panels[cameraKey()];
    const panel = panels.restore(override);
    ({ query, category, part, chapter, limit, mountBond, mountType, mountRarity } = panel);
    root.querySelectorAll('[data-map-route]').forEach(button => button.classList.toggle('active', button.dataset.mapRoute === state.route));
    root.querySelectorAll('[data-map-view]').forEach(button => button.classList.toggle('active', button.dataset.mapView === state.view));
    const size = state.view === 'capital' ? data.city : data;
    if (panel.camera) state.camera[cameraKey()] = panel.camera;
    if (initial || oldCamera !== cameraKey()) {
      canvas.setMap(state.route, state.view, [size.width, size.height], state.camera[cameraKey()]);
    } else if (panel.camera) canvas.restoreCamera(panel.camera);
    // Material results depend on the restored filters. Resolve saved IDs only
    // after they are ready and avoid moving the camera when restoring a pin.
    renderList(true);
    const ref = panel.selected;
    if (ref?.parent) show(ref.parent.type, ref.parent.id, false, ref.parent);
    if (ref) show(ref.type, ref.id, false, ref);
    if (firstVisit) {
      const next = materialRows.find(row => state.tracked?.route === state.route && row.quest.id === state.tracked.id)
        || materialRows.find(row => !store.completed.has(`${state.route}:quest:${row.quest.id}`));
      if (next) {
        show('quest', next.quest.id);
        canvas.fitSources();
      }
    }
    results.scrollTop = panel.resultTop;
    if (ref) details.scrollTop = panel.detailTop;
    if (firstVisit && selected) results.querySelector('.map-material-result.active')?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
    restoring = false;
    rememberPanel();
    store.save();
  }

  function selectPurchaseChapter(value) {
    state.licenseChapters[licenseKey()] = value;
    selected = null; details.hidden = true;
    renderList(true); store.save();
  }

  function changeTab(tab, carrySearch) {
    if (tab === state.tab || dedicated) return;
    const route = tab === 'supplies' ? 'theodora' : state.route;
    const view = ['supplies', 'materials', 'licenses'].includes(tab) ? 'world' : state.view;
    setMap({ tab, route, view }, carrySearch ? { query } : undefined);
  }

  root.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset;
    if ('mapClearFilters' in action) { setMap({}, {}); return; }
    if (action.mapTab) { changeTab(action.mapTab, 'mapCarrySearch' in action); return; }
    if ('mapFitSources' in action) { canvas.fitSources(); return; }
    if ('mapBack' in action && selected?.parent) { show(selected.parent.type, selected.parent.id, false, selected.parent); return; }
    if (action.mapLocate) {
      const pin = worldPins().find(point => point.id === action.mapLocate);
      if (!pin || !selected?.material) return;
      if (state.view !== 'world') {
        const { type, id } = selected;
        setMap({ view: 'world' }); show(type, id);
      }
      selected.located = pin.id;
      markLocated();
      updateCanvas();
      canvas.locate(pin);
      rememberPanel();
      return;
    }
    if (action.mapLicensePlace) { show('license', action.mapLicensePlace); return; }
    if (action.mapLicenseChapter) { selectPurchaseChapter(action.mapLicenseChapter); return; }
    if ('mapLicenseEarliest' in action) { selectPurchaseChapter(String(earliestLicenseChapter(catalog, state.route, state.licenseItem) ?? 'all')); return; }
    if ('mapLicenseAll' in action) { selectPurchaseChapter('all'); return; }
    if ('mapMountBond' in action && selected?.type === 'item' && mountRecord(selected.id)) {
      mountBond = Math.max(0, Math.min(4, Number(action.mapMountBond) || 0));
      const scroll = details.scrollTop;
      details.innerHTML = view.itemDetails(items.get(selected.id), catalog, state.route, { bond: mountBond, fixedRoute: dedicated });
      details.scrollTop = scroll;
      details.querySelector(`[data-map-mount-bond="${mountBond}"]`)?.focus({ preventScroll: true });
      rememberPanel();
      return;
    }
    if (dedicated && (action.mapItemRoute || action.mapRoute || action.mapView)) return;
    if (action.mapItemRoute) { setMap({ route: action.mapItemRoute, view: 'world' }); show('item', action.mapSourceItem); return; }
    if (action.mapRoute || action.mapView) {
      const route = action.mapRoute || state.route;
      const view = action.mapView || (state.tab === 'licenses' ? 'world' : state.view);
      const returnToWorld = action.mapView === 'world' && state.view === 'capital';
      const tab = returnToWorld && ['places', 'items', 'quests', 'materials', 'supplies', 'licenses'].includes(state.worldTab) ? state.worldTab : state.tab;
      if (route !== state.route || view !== state.view) setMap({ route, view, tab });
      return;
    }
    if (action.mapQuestTab) { if (state.questTab !== action.mapQuestTab) setMap({ questTab: action.mapQuestTab }); return; }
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
    if (action.mapComplete) {
      const key = `${state.route}:${action.mapComplete}`;
      store.toggle(store.completed, key);
      if (state.tab === 'supplies' && unfinished.checked && store.completed.has(key)) {
        selected = null; details.hidden = true; renderList();
      } else show(selected.type, selected.id, true);
      return;
    }
    if (action.mapTrack) {
      state.tracked = state.tracked?.id === action.mapTrack && state.tracked?.route === state.route ? null : { id: action.mapTrack, route: state.route };
      store.save();
      if (selected?.type === 'quest') show('quest', selected.id, true); else renderList();
    }
  };
  root.onchange = event => {
    if ([sourceFilter, typeFilter, startFilter].includes(event.target)) {
      selected = null; details.hidden = true;
      renderList(true); return;
    }
    if (event.target.id === 'map-license-type' && ['all', ...data.licenses.items].includes(event.target.value)) {
      state.licenseItem = event.target.value;
      selectPurchaseChapter(purchaseChapter());
    } else if (event.target.id === 'map-license-chapter') selectPurchaseChapter(event.target.value);
  };
  root.querySelector('#map-search').oninput = event => {
    query = event.target.value.trim(); limit = 80;
    selected = null; details.hidden = true; results.scrollTop = 0;
    rememberPanel();
    clearTimeout(searchTimer); searchTimer = setTimeout(() => renderList(true), 90);
  };
  root.querySelector('#map-part-filter').onchange = event => { part = event.target.value; renderList(true); };
  root.querySelector('#map-chapter-filter').onchange = event => { chapter = event.target.value; renderList(true); };
  root.querySelector('#map-mount-type').onchange = event => { mountType = event.target.value; renderList(true); };
  root.querySelector('#map-mount-rarity').onchange = event => { mountRarity = event.target.value; renderList(true); };
  unfinished.onchange = () => {
    if (state.tab === 'supplies') { selected = null; details.hidden = true; }
    renderList(true);
  };
  results.onscroll = details.onscroll = rememberPanel;
  const flush = () => { rememberPanel(); store.save(); };
  store.onRestore = () => { if (selected) show(selected.type, selected.id, true); else renderList(); };
  window.addEventListener('pagehide', flush);
  window.addEventListener('flush-map', flush);
  setMap({}, requestedQuest?.recruit || routes.has(destination.licenses) ? {} : undefined, true);
  if (requestedQuest?.recruit) show('quest',requestedQuest.id);
  return () => {
    clearTimeout(searchTimer);
    rememberPanel();
    disposed = true;
    results.onscroll = details.onscroll = null;
    canvas.destroy(); store.destroy();
    window.removeEventListener('pagehide', flush); window.removeEventListener('flush-map', flush);
  };
}
