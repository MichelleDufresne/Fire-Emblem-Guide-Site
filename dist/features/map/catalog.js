import { mountRecord, mountSearchText } from '../mounts/catalog.js';

let request;
export function loadCatalog() {
  return request ||= fetch('./map/data.json?v=20261219-2').then(response => response.json()).then(createCatalog);
}

export const searchText = text => String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();
export const matchesSearch = (text, query) => searchText(query).split(/\s+/).every(word => searchText(text).includes(word));
export const byName = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true });
export const placeOrder = (a, b) => a.type - b.type || byName(a, b);
export const questOrder = (a, b) => a.part - b.part || a.start - b.start || byName(a, b);

export function createCatalog(data) {
    const items = new Map(data.items.map(item => [item.id, item]));
    const quests = new Map(data.quests.map(quest => [quest.id, quest]));
    const battles = new Map(data.battles.map(battle => [battle.id, battle]));
    const routes = new Map(data.routes.map(route => [route.id, route]));
    for (const item of data.items) {
      if (mountRecord(item.id)) item.icon = mountRecord(item.id).icon;
      item.search = searchText(`${item.name} ${item.description} ${item.category} ${mountSearchText(item.id)}`);
    }
    for (const route of data.routes) {
      for (const pin of route.pins) pin.search = searchText([pin.name, data.types[pin.type].name, ...pin.items.map(id => items.get(id).name), ...pin.quests.map(id => quests.get(id).name)].join(' '));
    }
    for (const pin of data.city.pins) pin.search = pin.name.toLowerCase();
    const locations = new Map(data.routes.map(route => {
      const index = new Map();
      for (const pin of route.pins) for (const id of pin.items) {
        if (!index.has(id)) index.set(id, []);
        index.get(id).push(pin);
      }
      for (const pins of index.values()) pins.sort(byName);
      return [route.id, index];
    }));
    return { data, items, quests, battles, routes, locations };
}

export function itemSourceKinds(pin, id) {
  const kinds = [];
  if (pin.captures?.some(capture => capture.entries.some(entry => entry.id === id))) kinds.push('Capture');
  if (pin.offers?.some(offer => offer.id === id && !offer.costs.length)) kinds.push('Shop');
  if (pin.offers?.some(offer => offer.id === id && offer.costs.length)) kinds.push('Trade');
  if (pin.groups?.some(group => group.entries.some(entry => entry.id === id))) kinds.push('Gathering');
  if (pin.chests?.some(chest => chest.itemId === id)) kinds.push('Treasure chest');
  if (pin.pools?.some(pool => pool.some(entry => entry.id === id))) kinds.push('Dungeon drop');
  if (!kinds.length && pin.items.includes(id)) kinds.push(id.startsWith('RID_') ? 'Capture' : 'Gathering');
  return kinds;
}

export function mapHighlights(pins, { selected, tracked, quests, questIds = new Set(), matches = null }) {
  const highlights = new Map();
  for (const pin of pins) {
    if (matches?.has(pin.id)) highlights.set(pin.id, 'item');
    if (pin.quests.some(id => questIds.has(id))) highlights.set(pin.id, 'quest');
    if (selected?.type === 'item' && pin.items.includes(selected.id)) highlights.set(pin.id, 'item');
    if (selected?.type === 'quest') {
      const quest = quests.get(selected.id);
      if (quest?.delivery.some(id => pin.items.includes(id))) highlights.set(pin.id, 'source');
      if (pin.quests.includes(selected.id)) highlights.set(pin.id, 'quest');
    }
    if (tracked && pin.quests.includes(tracked.id)) highlights.set(pin.id, 'quest');
  }
  return highlights;
}

export function questMatchesChapter(quest, part, chapter) {
  if (part === 'all') return true;
  const p = Number(part);
  if (p < (quest.part || 1) || p > quest.endPart) return false;
  if (chapter === 'all') return true;
  const c = Number(chapter);
  return (p !== quest.part || c >= quest.start) && (p !== quest.endPart || c <= quest.end);
}

export function routeChapters(data, route) {
  return data.chapters.filter(chapter => chapter.route === route || (route !== 'salvation' && ['prologue', 'shared'].includes(chapter.route)));
}

export function dateText(date) {
  if (!date) return '';
  const time = String(date.time).padStart(4, '0');
  return `${date.month}/${date.day} ${time.slice(0, 2)}:${time.slice(2)}`;
}

export const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
