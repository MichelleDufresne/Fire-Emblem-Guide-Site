import { byName, matchesSearch, searchText } from './catalog.js';

// Search aliases for the delivery items, keyed by the game's item IDs.
// https://annasnotebook.net/route/quests/ (Theodora, military preparations)
const aliases = {
  IID_ヒシバナ: '菱花', IID_ホワイトトラウト: '白鳟 白鱒', IID_玉鋼: '玉钢 玉鋼',
  IID_メララ: '霉拉拉', IID_サンノミ: '太阳果 太陽果', IID_カーネボニート: '肉鲣 肉鰹',
  IID_ハードフィッシュ: '硬鱼 硬魚', IID_ラドンローチ: '拉冬泥鳅 拉冬泥鰍',
  IID_ロカ: '洛卡', IID_コーシャルーガー: '柯夏鲁雀鳝 柯夏魯雀鱔',
  IID_サバクキビ: '沙漠黍', IID_毒石: '毒石', IID_リルフィッシュ: '里尔鱼 里爾魚', IID_海星石: '海星石'
};
const guides = new WeakMap();
const methods = { Vegetables: 'Harvesting', Ore: 'Mining', Fishing: 'Fishing' };
const kindOrder = ['Gathering', 'Dungeon drop', 'Treasure chest', 'Shop', 'Trade', 'Other'];
export const isSupply = quest => quest?.category === 'Preparations' && quest.routes.includes('theodora');

function sourceRecords(pin, id, types) {
  const sources = [];
  const add = (kind, details = {}) => sources.push({ pin, kind, method: kind, ...details });
  for (const group of pin.groups) {
    const entry = group.entries.find(e => e.id === id);
    if (!entry) continue;
    add('Gathering', {
      method: methods[types[pin.type].name] || 'Gathering',
      weight: entry.weight, rare: entry.rare, first: entry.first,
      requires: [...new Set([...group.requires, ...entry.requires])]
    });
  }
  pin.pools.forEach((pool, index) => {
    const drop = pool.find(e => e.id === id);
    if (drop) add('Dungeon drop', { pool: index + 1, weight: drop.weight, count: drop.count });
  });
  if (pin.chests.some(chest => chest.itemId === id)) add('Treasure chest');
  for (const kind of ['Shop', 'Trade']) {
    const offers = pin.offers.filter(o => o.id === id && Boolean(o.costs.length) === (kind === 'Trade'));
    if (offers.length) add(kind, { offers });
  }
  // A few legacy pins list an item without a gathering or loot table.
  if (!sources.length) add('Other');
  return sources;
}

export function materialGuide(catalog, route) {
  if (!guides.has(catalog)) guides.set(catalog, new Map());
  const routes = guides.get(catalog);
  if (routes.has(route)) return routes.get(route);
  const guide = new Map();
  const requests = catalog.data.quests.filter(q => isSupply(q) && q.routes.includes(route));
  const locations = catalog.locations.get(route);
  for (const item of catalog.data.items) {
    if (!item.material) continue;
    const quest = requests.find(q => q.delivery.includes(item.id));
    const sources = (locations.get(item.id) || []).flatMap(pin => sourceRecords(pin, item.id, catalog.data.types));
    sources.sort((a, b) => kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind)
      || (b.weight ?? 0) - (a.weight ?? 0) || byName(a.pin, b.pin));
    const search = searchText([item.name, item.category, aliases[item.id], item.id.slice(4),
      quest?.name, quest?.client, quest && 'Theodora supplies 补给 補給 戰備增強 战备增强'].join(' '));
    guide.set(item.id, { item, quest, sources, search });
  }
  routes.set(route, guide);
  return guide;
}

export function findMaterials(catalog, route, {
  query = '', source = 'all', category = 'all', supplies = false, chapter = 'all', completed = null
} = {}) {
  const result = [];
  for (const entry of materialGuide(catalog, route).values()) {
    const { item, quest, sources } = entry;
    if (supplies) {
      if (!quest || (chapter !== 'all' && quest.start !== Number(chapter))) continue;
      if (completed?.has(`${route}:quest:${quest.id}`)) continue;
    } else if (category !== 'all' && category !== item.category) continue;
    const nameMatch = !query || matchesSearch(entry.search, query);
    const matches = sources.filter(s => (source === 'all' || s.kind === source || s.method === source)
      && (nameMatch || matchesSearch(`${entry.search} ${s.pin.name} ${s.kind} ${s.method}`, query)));
    if (matches.length || (!sources.length && nameMatch && source === 'all')) result.push({ ...entry, sources: matches });
  }
  return result.sort((a, b) => supplies ? a.quest.start - b.quest.start || byName(a.item, b.item)
    : Number(!a.sources.length) - Number(!b.sources.length) || a.item.category.localeCompare(b.item.category) || byName(a.item, b.item));
}

export const sourcePins = entries => new Set(entries.flatMap(entry => entry.sources.map(s => s.pin.id)));
