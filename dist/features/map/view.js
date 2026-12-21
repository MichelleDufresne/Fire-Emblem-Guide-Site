import { portraits } from '../../character-meta.js';
import { escape as e, dateText, routeChapters, itemSourceKinds } from './catalog.js';
import { mountRecord, mountTypes, rarityLabels } from '../mounts/catalog.js';
import { mountBadge, mountTooltip, mountChips, mountDetails } from '../mounts/view.js';

const image = (src, className = '') => `<img class="${className}" src="${e(src)}" alt="" loading="lazy" decoding="async" draggable="false">`;
const section = (title, content) => content ? `<section><h3>${title}</h3>${content}</section>` : '';
const empty = text => `<p class="map-empty">${text}</p>`;
const badge = (text, kind = '') => `<span class="map-badge ${kind}">${e(text)}</span>`;
const field = (label, value) => `<div class="map-fact"><span>${label}</span><strong>${e(value)}</strong></div>`;
const itemButton = (item, suffix = '') => `<button class="map-item-link" data-map-item="${e(item.id)}">${image(item.icon)}<span>${e(item.name)}${suffix}</span></button>`;
const placeButton = (pin, types, subtitle = '') => `<button class="map-location-link" data-map-place="${e(pin.id)}">${image(types[pin.type].icon)}<span>${e(pin.name)}${subtitle ? `<small>${e(subtitle)}</small>` : ''}</span><b aria-hidden="true">›</b></button>`;
const questButton = quest => `<button class="map-related-quest" data-map-quest="${e(quest.id)}">${e(quest.name)}<span>›</span></button>`;

export function layout(data) {
  return `<div class="map-routes" aria-label="Map route">${data.routes.map(route => `<button data-map-route="${route.id}">${portraits[route.portrait] ? image(portraits[route.portrait]) : '<span class="map-part">III</span>'}<span>${route.name}</span></button>`).join('')}<div class="map-view-tabs"><button data-map-view="world">World map</button><button data-map-view="capital">Imperial capital</button></div></div>
    <section class="map-workspace">
      <aside class="map-library">
        <div class="map-library-tabs" role="tablist" aria-label="Atlas library"><button role="tab" data-map-tab="places">Places</button><button role="tab" data-map-tab="items">Items</button><button role="tab" data-map-tab="quests">Quests</button><button role="tab" data-map-tab="licenses">Licenses</button></div>
        <div class="map-license-filters" hidden></div>
        <label class="map-search"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg><input id="map-search" placeholder="Search the atlas" aria-label="Search the atlas"></label>
        <div class="map-categories">${['All', 'Places', 'Dungeons', 'Materials', 'Mounts'].map(category => `<button data-map-category="${category}">${category}</button>`).join('')}</div>
        <div class="map-mount-filters" hidden><select id="map-mount-type" aria-label="Mount type"><option value="All">All mount types</option>${mountTypes.map(type => `<option>${type}</option>`).join('')}</select><select id="map-mount-rarity" aria-label="Mount encounter rarity"><option value="All">All encounters</option>${Object.entries(rarityLabels).map(([key, name]) => `<option value="${key}">${name}</option>`).join('')}</select></div>
        <div class="map-quest-filters" hidden><div class="map-quest-tabs"><button data-map-quest-tab="main">Main story</button><button data-map-quest-tab="side">Side quests</button></div><div class="map-chapter-filters"><select id="map-part-filter" aria-label="Story part"><option value="all">All parts</option><option value="0">Prologue</option><option value="1">Part I</option><option value="2">Part II</option><option value="3">Part III</option></select><select id="map-chapter-filter" aria-label="Chapter"><option value="all">All chapters</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Chapter ${i + 1}</option>`).join('')}</select></div></div>
        <div class="map-list-heading"><strong id="map-count"></strong><label><input type="checkbox" id="map-unfinished"><span data-map-status-label>Unvisited</span></label></div>
        <div class="map-results" role="list"></div>
        <a class="map-source" href="https://fireemblem.top/en/maps" target="_blank" rel="noreferrer">Map & game data · fireemblem.top</a>
      </aside>
      <div class="map-stage"><canvas tabindex="0" aria-label="World map. Drag to pan, scroll to zoom, or choose a location from the list."></canvas><div class="map-place-label" hidden></div><div class="map-tracker" hidden></div><div class="map-compass" aria-hidden="true"><span>N</span>✧</div><div class="map-controls"><button data-map-zoom="1" aria-label="Zoom map in">+</button><button data-map-zoom="-1" aria-label="Zoom map out">−</button><button data-map-fit aria-label="Fit map">⌖</button><button data-map-native aria-label="Actual image size" title="Actual image size">1:1</button><span data-map-scale></span></div><div class="map-details" hidden></div></div>
    </section>`;
}

export function placeResult(pin, data, visited, active, hasNote) {
  const type = data.types[pin.type];
  return `<button class="map-result ${active ? 'active' : ''}" data-map-place="${e(pin.id)}"><span class="map-type-icon" style="--pin-color:${type.color}">${image(type.icon)}${visited ? '<i>✓</i>' : ''}</span><span><strong>${e(pin.name)}</strong><small>${type.name}${pin.quests.length ? ` · ${pin.quests.length} quest${pin.quests.length === 1 ? '' : 's'}` : ''}</small></span>${hasNote ? '<span class="map-note-dot" title="Has a note"></span>' : ''}</button>`;
}

export function itemResult(item, active, sources = 0) {
  const mount = mountRecord(item.id);
  return `<button class="map-result ${active ? 'active' : ''}" data-map-item="${e(item.id)}"${mount ? ` title="${e(mountTooltip(item.id))}"` : ''}><span class="map-type-icon">${image(item.icon)}</span><span><strong>${e(item.name)}</strong><small>${e(mount?.type || item.category)} · ${sources ? `${sources} location${sources === 1 ? '' : 's'}` : 'No mapped location'}</small>${mountBadge(item.id)}</span></button>`;
}

export function groupedResults(entries, group, render) {
  const groups = new Map();
  for (const entry of entries) {
    const key = group(entry);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  return [...groups].map(([name, rows]) => `<div class="map-result-group"><h3>${e(name)}<span>${rows.length}</span></h3>${rows.map(render).join('')}</div>`).join('');
}

export function questResult(quest, complete, active) {
  const range = quest.recruit ? 'Part III · Sec. 2–6' : quest.start ? `Part ${quest.part} · Ch. ${quest.start}${quest.end !== quest.start ? `–${quest.end}` : ''}` : `Through Part ${quest.endPart} · Ch. ${quest.end}`;
  return `<button class="map-result ${active ? 'active' : ''}" data-map-quest="${e(quest.id)}"><span class="map-quest-mark ${complete ? 'done' : ''}">${complete ? '✓' : '!'}</span><span><strong>${e(quest.name)}</strong><small>${e(quest.category)} · ${range}</small></span></button>`;
}

export function chapterResults(chapters, catalog, route, completed, query, unfinished) {
  return chapters.map(chapter => {
    const battles = chapter.battles.map(id => catalog.battles.get(id)).filter(battle => battle.name.toLowerCase().includes(query) && (!unfinished || !completed.has(`${route}:battle:${battle.id}`)));
    if (!battles.length) return '';
    return `<div class="map-chapter-heading">${chapter.part ? `Part ${chapter.part}` : 'Prologue'} · Chapter ${chapter.chapter}</div>${battles.map(battle => `<button class="map-result" data-map-battle="${battle.id}"><span class="map-quest-mark main ${completed.has(`${route}:battle:${battle.id}`) ? 'done' : ''}">${completed.has(`${route}:battle:${battle.id}`) ? '✓' : '◆'}</span><span><strong>${e(battle.name)}</strong><small>${battle.optional ? 'Optional battle' : 'Story battle'} · ${battle.enemies} enemies</small></span></button>`).join('')}`;
  }).join('');
}

function heading(type, title, icon = '') {
  return `<div class="map-detail-heading"><span class="map-detail-type">${type}</span><button data-map-close aria-label="Close details">×</button></div><div class="map-detail-title">${icon ? image(icon) : ''}<h2>${e(title)}</h2></div>`;
}

function itemCounts(ids, items) {
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
  return [...counts].map(([id, count]) => itemButton(items.get(id), count > 1 ? ` ×${count}` : '')).join('');
}

function weightedItems(entries, items, quests) {
  return entries.map(entry => `<div class="map-drop">${itemButton(items.get(entry.id), entry.count > 1 ? ` ×${entry.count}` : '')}<div class="map-drop-meta">${entry.first ? badge('First visit') : ''}${entry.rare ? badge('Rare', 'rare') : ''}<span>Weight ${entry.weight}</span></div>${entry.requires?.length ? `<div class="map-condition">Accept ${entry.requires.map(id => questButton(quests.get(id))).join('')}</div>` : ''}</div>`).join('');
}

const chestIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 11V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v4M3 11h18v10H3zM8 3v8m8-8v8M10 9h4v5h-4z"/></svg>';
function chestDetails(chests, items, itemId) {
  return chests.map((chest, index) => !itemId || chest.itemId === itemId ? `<div class="map-chest"><div class="map-chest-heading">${chestIcon}<span>Chest ${index + 1}</span>${chest.floor ? badge(`Floor ${chest.floor}`) : ''}</div>${itemId ? '' : itemButton(items.get(chest.itemId))}${chest.notes.map(note => `<p class="map-condition">${e(note)}</p>`).join('')}${chest.conditional ? '<p class="map-condition">Story condition unverified</p>' : ''}</div>` : '').join('');
}

function offerDetails(offer, items) {
  return `<div class="map-offer">${itemButton(items.get(offer.id))}<div class="map-offer-terms">${offer.price != null ? badge(`${offer.price.toLocaleString('en-US')} G`) : ''}${offer.stock != null ? badge(offer.stock === 'unlimited' ? 'Unlimited stock' : `Stock ${offer.stock}`) : ''}${offer.renown ? badge(`Renown ${offer.renown}`, 'rare') : ''}${offer.fromChapter ? badge(`Ch. ${offer.fromChapter}+`) : ''}${offer.restock ? badge(`+${offer.restock}/chapter`) : ''}</div>${offer.costs.length ? `<div class="map-trade-cost"><span>Exchange</span>${offer.costs.map(cost => itemButton(items.get(cost.id), ` ×${cost.count}`)).join('')}</div>` : ''}</div>`;
}

function captureDetails(captures, items, quests) {
  return captures.map(capture => capture.entries.map(entry => `<div class="map-capture-card" title="${e(mountTooltip(entry.id, 4))}"><div class="map-capture">${itemButton(items.get(entry.id))}${mountBadge(entry.id, entry.rare ? 'rare' : 'standard')}</div><div class="map-drop-meta"><span>Encounter weight ${entry.weight}</span></div><div class="map-capture-stats"><span>Bond 5 · Stats</span><div>${mountChips(entry.id, 4)}</div><span>Growth</span><div>${mountChips(entry.id, 4, 'growth')}</div></div></div>`).join('') + (capture.quest ? `<div class="map-condition">Related quest${questButton(quests.get(capture.quest))}</div>` : '')).join('');
}

export function placeDetails(pin, catalog, store, route) {
  const { data, items, quests } = catalog;
  const type = data.types[pin.type];
  const related = pin.quests.map(id => quests.get(id)).filter(quest => quest.routes.includes(route));
  const sideQuests = related.filter(q => !q.recruit);
  const detailed = new Set([...(pin.offers || []).map(o => o.id), ...(pin.captures || []).flatMap(c => c.entries.map(e => e.id)), ...(pin.chests || []).map(chest => chest.itemId), ...pin.groups.flatMap(g => g.entries.map(e => e.id)), ...pin.pools.flatMap(p => p.map(e => e.id))]);
  const shopGroups = new Map();
  for (const offer of pin.offers || []) { if (!shopGroups.has(offer.shop)) shopGroups.set(offer.shop, []); shopGroups.get(offer.shop).push(offer); }
  const travel = (pin.travel || []).map(connection => {
    const destination = catalog.routes.get(route).pins.find(p => p.native === connection.to);
    return destination ? `<div class="map-travel">${placeButton(destination, data.types, `${connection.fare} G`)}${connection.requires.map(id => `<div class="map-condition">Related quest${questButton(quests.get(id))}</div>`).join('')}</div>` : '';
  }).join('');
  return heading(type.name, pin.name, type.icon) + `<button class="map-visited ${store.visited.has(pin.id) ? 'done' : ''}" data-map-visited="${e(pin.id)}">${store.visited.has(pin.id) ? 'Visited' : 'Mark visited'}</button>` +
    section('Recruitment', related.filter(q=>q.recruit).map(questButton).join('')) +
    section(`Treasure chests <span>${(pin.chests || []).length}</span>`, chestDetails(pin.chests || [], items)) +
    section('Mount capture', captureDetails(pin.captures || [], items, quests)) +
    section('Available here', pin.items.filter(id => !detailed.has(id)).map(id => itemButton(items.get(id))).join('')) +
    pin.groups.map(group => section('Gathering', (group.requires.length ? `<div class="map-condition">Accept ${group.requires.map(id => questButton(quests.get(id))).join('')}</div>` : '') + weightedItems(group.entries, items, quests))).join('') +
    pin.pools.map((pool, index) => section(`Dungeon drop pool ${index + 1}`, weightedItems(pool, items, quests))).join('') +
    [...shopGroups].map(([name, offers]) => section(e(name), offers.map(offer => offerDetails(offer, items)).join(''))).join('') +
    section('Travel', travel) +
    section(`Side quests <span>${sideQuests.length}</span>`, sideQuests.map(questButton).join('')) +
    section('Field note', `<textarea id="map-note" aria-label="Place note" placeholder="Add a note…">${e(store.state.notes[pin.id] || '')}</textarea>`);
}

export function itemDetails(item, catalog, route, { bond = 0 } = {}) {
  const pins = catalog.locations.get(route).get(item.id) || [];
  const rewards = catalog.data.quests.filter(quest => quest.routes.includes(route) && quest.rewards.includes(item.id));
  const requested = catalog.data.quests.filter(quest => quest.routes.includes(route) && quest.delivery.includes(item.id));
  const mount = mountRecord(item.id);
  return heading(mount?.type || item.category, item.name, item.icon) + (mount ? mountDetails(item.id, { bond }) : item.description ? `<p class="map-description">${e(item.description)}</p>` : '') +
    section(`Locations · ${catalog.routes.get(route).name}`, pins.map(pin => `<div class="map-item-source">${placeButton(pin, catalog.data.types, itemSourceKinds(pin, item.id).join(' · '))}${chestDetails(pin.chests || [], catalog.items, item.id)}${(pin.offers || []).filter(offer => offer.id === item.id).map(offer => `<div class="map-source-terms"><small>${e(offer.shop)}</small>${offerDetails(offer, catalog.items)}</div>`).join('')}${(pin.captures || []).filter(capture => capture.entries.some(entry => entry.id === item.id)).flatMap(capture => capture.quest ? [questButton(catalog.quests.get(capture.quest))] : []).join('')}</div>`).join('') || empty('No mapped source on this route.')) +
    section('Other routes', [...catalog.locations].filter(([id, index]) => id !== route && index.has(item.id)).map(([id, index]) => `<button class="map-route-source" data-map-item-route="${id}" data-map-source-item="${e(item.id)}">${e(catalog.routes.get(id).name)}<span>${index.get(item.id).length} locations</span></button>`).join('')) +
    section('Quest rewards', rewards.map(questButton).join('')) + section('Requested for', requested.map(questButton).join(''));
}

export function questDetails(quest, catalog, store, route) {
  const complete = store.completed.has(`${route}:quest:${quest.id}`);
  const tracked = store.state.tracked?.id === quest.id && store.state.tracked?.route === route;
  const timing = quest.timing[route] || [];
  const pins = [...catalog.routes.get(route).pins, ...catalog.data.city.pins].filter(pin => pin.quests.includes(quest.id));
  const timeline = timing.map(time => `<div class="map-time-window">${field('Chapter gate', `Part ${time.part} · Chapter ${time.chapter}`)}${time.gate ? field('After', dateText(time.gate)) : ''}${time.windows.map(window => field('Accept', `${dateText(window.start)} – ${dateText(window.end)}`)).join('')}${time.deadline ? field('Deadline', dateText(time.deadline)) : ''}</div>`).join('');
  const requirements = quest.requirements.map(id => questButton(catalog.quests.get(id))).join('') + quest.flags.map(flag => `<p class="map-condition">${e(flag)}</p>`).join('') + (quest.fame ? field('Renown rank', quest.fame) : '') + (quest.routeOrder ? field('Route-order threshold', quest.routeOrder) + '<p class="map-condition">Counter timing is unverified; this is not a playthrough count.</p>' : '');
  return heading(quest.category, quest.name) + `<div class="map-detail-actions"><button class="map-visited ${complete ? 'done' : ''}" data-map-complete="quest:${e(quest.id)}">${complete ? 'Completed' : 'Mark complete'}</button><button class="map-track-button ${tracked ? 'active' : ''}" data-map-track="${e(quest.id)}">${tracked ? 'Untrack' : 'Track'}</button></div>` +
    section('Objective', `<p class="map-objective">${e(quest.objective)}</p>${quest.client ? field('Client', quest.client) : ''}${quest.recommendedLevel ? field('Recommended level', quest.recommendedLevel) : ''}`) +
    section('Timing', quest.recruit ? field('Part III', 'Sections 2–6') : timeline || (quest.start ? field('From', `Part ${quest.part} · Chapter ${quest.start}`) : '') + field('Through', `Part ${quest.endPart} · Chapter ${quest.end}`)) +
    section('Requirements', requirements) +
    section('Deliver', quest.delivery.map(id => itemButton(catalog.items.get(id), ` ×${quest.quantity}`)).join('') + (quest.deliveryType ? field('Accepted category', `${quest.deliveryType} ×${quest.quantity}`) : '')) +
    section('Destinations', pins.map(pin => placeButton(pin, catalog.data.types)).join('') || empty('No destination pin on this route.')) +
    section('Rewards', (quest.recruit ? field('Joins the party', quest.recruit) : '') + itemCounts(quest.rewards, catalog.items) + (quest.gold ? field('Gold', quest.gold.toLocaleString('en-US')) : '') + (quest.renown ? field('Renown', quest.renown) : '')) +
    section('Mutually exclusive', quest.conflicts.map(id => questButton(catalog.quests.get(id))).join(''));
}

export function battleDetails(battle, catalog, store, route) {
  const chapters = routeChapters(catalog.data, route).filter(chapter => chapter.battles.includes(battle.id));
  const complete = store.completed.has(`${route}:battle:${battle.id}`);
  return heading(battle.optional ? 'Optional battle' : 'Main story', battle.name) +
    `<button class="map-visited ${complete ? 'done' : ''}" data-map-complete="battle:${battle.id}">${complete ? 'Completed' : 'Mark complete'}</button>` +
    section('Chapter', chapters.map(chapter => field(chapter.part ? `Part ${chapter.part}` : 'Prologue', `Chapter ${chapter.chapter}`)).join('')) +
    section('Victory objectives', battle.victory.map(text => `<p class="map-objective">${e(text)}</p>`).join('')) +
    section('Defeat triggers', battle.defeat.map(text => `<p class="map-objective danger">${e(text)}</p>`).join('')) +
    (battle.victory.length + battle.defeat.length > 1 ? '<p class="map-condition">Objectives listed across battle phases; follow the active in-game condition.</p>' : '') +
    section('Battle', field('Enemies', battle.enemies) + field('Scripted events', battle.events) + field('Battlefield', `${battle.mapSize[0]} × ${battle.mapSize[1]}`)) +
    `<a class="map-guide-link" href="https://fireemblem.top/en/walkthrough/${battle.id}" target="_blank" rel="noreferrer">Battlefield & reinforcements</a>`;
}
