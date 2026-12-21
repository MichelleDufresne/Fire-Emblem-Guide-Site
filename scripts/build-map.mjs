import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { battleObjectives } from './battle-objectives.mjs';
import { createItemLookup, shopOffers, mountEncounters } from './map-sources.mjs';
import { dungeonChests } from './map-chests.mjs';
import { mountRecord } from '../dist/features/mounts/catalog.js';
import { buildLicenseGuide } from './map-licenses.mjs';
import { addSalvationQuests, addAnnaShop } from './salvation.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(process.argv[2] || path.join(project, '../emblem-reference'));
const read = name => JSON.parse(fs.readFileSync(path.join(source, name), 'utf8'));
const output = path.join(project, 'dist/map');
const world = read('world-map.json');
const rules = read('map-rules.json');
const activity = read('map-activities.json');
const supplements = read('map-supplements.json');
const english = read('map-english.json');
const itemTexts = read('database-items-en-props.json');
const questTexts = read('database-sidequests-en-props.json').translations;
const rawQuests = read('3801-data-1.json');
const timelines = read('3801-data-2.json').C;
const categories = read('3801-data-0.json');
const destinations = read('3801-data-6.json');
const walkthrough = read('walkthrough-en-props.json');
const battleDetails = read('battle-objectives.json');
const icons = read('5506-data-0.json').$;
const assets = new Map();
const clean = text => (text || '').replace(/\s+/g, ' ').trim();
const translated = id => itemTexts.translations[id] || itemTexts.mountTranslations[id];
const placeName = id => id === '帝都ダグシオン(ダンジョン)' ? 'Dagsion Underground' : english[id]?.translated.includes('name') ? english[id].values.name : null;
const routeNames = { kai: 'Cai', dietrich: 'Dietrich', theodora: 'Theodora', leda: 'Leda', salvation: 'Part III' };
const routeIds = { 凯伊: 'kai', 迪托利希: 'dietrich', 赛奥朵拉: 'theodora', 蕾达: 'leda', 救世: 'salvation' };
const categoryNames = { 普通支线: 'Side quest', 角色专属: 'Character', 指导: 'Training', 助人: 'Assistance', 挑战书: 'Challenge', 战备增强: 'Preparations', 表演: 'Performance', 救世篇: 'Restoration' };

function asset(url, prefix) {
  const file = `icons/${prefix}-${url.split('/').pop()}`;
  assets.set(file, url);
  return `./map/${file}`;
}

const typeNames = ['City', 'Settlement', 'Dungeon', 'Posthouse', 'Temple', 'Checkpoint', 'Feast', 'Vegetables', 'Fishing', 'Items', 'Wilderness', 'Horse', 'Ornius', 'Pegasus', 'Dragon', 'Ore', 'Junction', 'Fortress'];
const typeCategories = ['Places', 'Places', 'Dungeons', 'Places', 'Places', 'Places', 'Places', 'Materials', 'Materials', 'Materials', 'Places', 'Mounts', 'Mounts', 'Mounts', 'Mounts', 'Materials', 'Places', 'Places'];
const types = world.types.map((t, i) => ({ id: i, name: typeNames[i], category: typeCategories[i], color: t.c, icon: asset(t.icon, 'place') }));
for (const box of Object.values(read('9907-data-0.json'))) {
  for (const item of box.items) if (item.icon && !icons[item.id]) icons[item.id] = item.icon;
}
const materialCategories = { 锻造素材: 'Smithing', 食材: 'Ingredients', 其他物品: 'Materials', 箱子: 'Containers', 消耗品: 'Consumables', 指南书: 'Manuals' };
const items = Object.entries({ ...itemTexts.translations, ...itemTexts.mountTranslations }).map(([id, text]) => {
  const material = world.mats.find(m => m.jp === id);
  return { id, name: text.name, description: clean(text.description), material: !!material && !id.startsWith('RID_'), category: id.startsWith('RID_') ? 'Mounts' : materialCategories[material?.cat] || 'Equipment & items', icon: mountRecord(id)?.icon || (icons[id] ? asset(icons[id], icons[id].includes('/weapons/') ? 'weapon' : 'item') : types[id.startsWith('RID_') ? ({ '坐骑·马': 11, '坐骑·欧鲁尼乌斯': 12, '坐骑·飞马': 13, '坐骑·巴乌': 14 }[material?.cat] ?? 11) : 9].icon) };
});
const itemIds = new Set(items.map(i => i.id));
const itemRecords = new Map(items.map(item => [item.id, item]));
const itemLookup = createItemLookup(read('database-items-d_0_3_translations.json'), world.mats, itemIds);
const missingGoals = {
  '与富豪老人对话': 'Speak to the wealthy elderly man.',
  '打倒冥界兵': 'Defeat the Netherworld soldiers.',
  '打倒“僭上的山贼团”': 'Defeat the bandit group at the destination.',
  '打倒龙僵尸': 'Defeat the zombie dragon.',
  '打倒神殿兵': 'Defeat the temple soldiers.',
  '打倒暴食巨兽': 'Defeat the ravenous giant beast.',
  '打倒成群的害虫': 'Defeat the swarm of pests.',
  '打倒“缠影咒术师团”': 'Defeat the sorcerer group at the destination.',
  '打倒巨翼怪鸟': 'Defeat the giant bird.',
  '打倒遗迹的魔像': 'Defeat the golem in the ruins.',
  '打倒无赖': 'Defeat the ruffians.',
  '沙虫': 'Find a sandworm at the destination.'
};
const flagNames = {
  '2部クリア_カイ篇': "Complete Part II on Cai's route.",
  'アウロラ神殿本殿_スポット復興済': "Restore Aurora's Temple sanctuary.",
  'サブクエ_レダ篇_踊り子への道_受注可能': 'Unlock the path-to-dancer quest.',
  '共有_兵種解放_戦象兵': 'Unlock the War Elephant class.'
};
const deliveryTypes = {
  'SDKID_お取り寄せ野菜': 'Requested vegetables', 'SDKID_お取り寄せ野菜2': 'Requested vegetables', 'SDKID_お取り寄せ野菜3': 'Requested vegetables',
  'SDKID_ガルムなど': 'Garum or another accepted item', 'SDKID_虫真珠など': 'Insect pearls or another accepted item',
  'SDKID_ダ・ミナの武器': 'A Da Mina weapon', 'SDKID_彫像': 'A statue'
};
const quests = rawQuests.map(q => {
  const field = label => q.fields.find(f => f.label === label);
  const value = label => field(label)?.value;
  const ids = label => field(label)?.nativeIds || [];
  const text = questTexts[q.id];
  const timing = {};
  for (const [name, route] of Object.entries(routeIds)) {
    const code = Object.keys(routeNames).indexOf(route) + 1;
    const codes = route === 'salvation' ? [9] : [q.time.startPart <= 1 && code, q.time.endPart >= 2 && code + 4].filter(Boolean);
    const applicable = q.reference?.routes?.[name]?.applicable;
    if (applicable === '×' || (route === 'salvation' ? q.time.endPart < 3 : q.time.startPart >= 3)) continue;
    if (q.time.route && !codes.includes(q.time.route)) continue;
    if (codes.every(c => q.time.excluded.includes(c))) continue;
    const candidates = (timelines[q.id]?.candidates || []).filter(c => codes.includes(c.routeCode) && !q.time.excluded.includes(c.routeCode));
    // A chapter gate and an acceptance window are distinct conditions in the timeline.
    timing[route] = candidates.map(c => ({ part: c.chapterGate?.part || q.time.startPart, chapter: c.chapterGate?.chapter || q.time.startChapter, gate: c.chapterGate?.date || null, windows: c.startWindows.map(w => ({ part: w.part, chapter: w.chapter, start: w.start, end: w.end })), deadline: c.endWindow?.end || null }));
  }
  const goal = clean(text.goal) || missingGoals[value('达成条件')] || (/^与.+对话$/.test(value('达成条件')) ? `Speak to ${text.client}.` : '');
  const destination = destinations[q.id]?.destination || '';
  const places = ids('目的地');
  if (!places.length && /帝都|上层.*神殿|上层上参道/.test(destination)) places.push('帝都ダグシオン');
  const cityPlaces = /大斗技场前/.test(destination) ? ['capital-0'] : /旅店前/.test(destination) ? ['capital-2'] : /上层上参道/.test(destination) ? ['capital-3'] : [];
  return { id: q.id, name: text.name, client: text.client || '', objective: goal, category: categoryNames[categories[q.id]?.category] || 'Side quest', routes: Object.keys(timing), timing, part: q.time.startPart, endPart: q.time.endPart, start: q.time.startChapter, end: q.time.endChapter, routeOrder: q.time.cycle, places, cityPlaces, requirements: ids('前置完成任务'), flags: (value('所需标记') || []).map(f => flagNames[f]), conflicts: ids('互斥任务'), delivery: [...ids('交付物品'), ...ids('交付坐骑')], quantity: value('交付数量') || 1, deliveryType: deliveryTypes[value('交付物品类型')] || '', rewards: [...ids('奖励物品'), ...ids('奖励坐骑')], gold: value('金币') || 0, renown: value('名声') || 0, fame: value('名声等级要求') || 0, recommendedLevel: value('推荐等级') || 0 };
});
addSalvationQuests(quests);
const questIds = new Set(quests.map(q => q.id));
const questCondition = flag => `SQID_${flag.replace(/^サブクエ_/, '').replace(/_受注中$/, '')}`;
const portraits = { kai: 'PID_カイ', dietrich: 'PID_ディートリヒ', theodora: 'PID_セオドラ', leda: 'PID_レダ', salvation: 'PID_ミュー' };
const routes = world.maps.map(route => ({
  id: route.slug, name: routeNames[route.slug], portrait: portraits[route.slug],
  pins: route.pins.map(p => {
    const native = rules.pins[p.k] || p.j;
    const offers = shopOffers(p.d, itemLookup);
    const captures = mountEncounters(supplements.places[native], route.slug, itemIds, questIds);
    const travel = activity.stations.filter(s => s.from === native && !(route.slug === 'kai' && s.kaiForbidden)).map(s => ({ to: s.to, name: placeName(s.to), fare: s.fare, requires: [...new Set([s.quest, ...s.flags.map(f => `SQID_${f.replace(/^サブクエ_/, '').replace(/_クリア済$/, '')}`)].filter(id => questIds.has(id)))] })).filter(s => s.name);
    const dungeonConfig = activity.dungeonLinks[native]?.config || activity.fields[native];
    const dungeon = activity.dungeons[dungeonConfig];
    const chests = dungeonChests(activity.chests[dungeonConfig], route.slug, native, itemRecords);
    const groups = (supplements.places[native]?.groups || []).map(g => ({
      requires: g.conditions.map(questCondition).filter(id => questIds.has(id)),
      entries: g.entries.map(e => ({ id: `IID_${e.id}`, weight: e.weight, rare: e.rare, first: e.first, requires: e.conditions.map(questCondition).filter(id => questIds.has(id)) })).filter(e => itemIds.has(e.id))
    })).filter(g => g.entries.length);
    // Dungeon pools alternate between Parts I–II and Part III; retain their individual weights.
    const pools = dungeon ? dungeon.pools.filter((_, i) => route.slug === 'salvation' ? i === 1 || i === 3 : i === 0 || i === 2).map(pool => pool.filter(e => itemIds.has(e.id) && e.count > 0).map(({ id, count, weight }) => ({ id, count, weight }))).filter(pool => pool.length) : [];
    return { id: p.k, name: placeName(native) || (p.n === '蒙思商人' ? 'Mons Merchant' : null), native, x: p.x, y: p.y, type: world.types.findIndex(t => t.jp === p.t), items: [...new Set([...world.mats.filter(m => m.at.includes(p.k) && itemIds.has(m.jp)).map(m => m.jp), ...groups.flatMap(g => g.entries.map(e => e.id)), ...pools.flatMap(pool => pool.map(e => e.id)), ...chests.map(chest => chest.itemId), ...offers.map(o => o.id), ...captures.flatMap(c => c.entries.map(e => e.id))])], offers, captures, travel, quests: quests.filter(q => q.places.includes(native) && q.routes.includes(route.slug)).map(q => q.id), groups, pools, chests };
  }).filter(p => p.name && p.type >= 0)
}));
const chapterRoutes = { '序幕': 'prologue', '凯伊篇': 'kai', '迪托利希篇': 'dietrich', '赛奥朵拉篇': 'theodora', '蕾达篇': 'leda', '第2部': 'shared', '救世篇': 'salvation' };
const chapters = walkthrough.chapters.map(c => ({ id: `${chapterRoutes[c.route]}-${c.part}-${c.chapter}`, route: chapterRoutes[c.route], part: c.part, chapter: c.chapter, battles: c.battles }));
const chapterBattles = new Set(chapters.flatMap(chapter => chapter.battles));
const battles = walkthrough.battles.filter(b => chapterBattles.has(b.id)).map(b => ({ id: b.id, name: b.name, enemies: b.enemyCount, events: b.events, optional: !/^SC\d\d_/.test(b.id), ...battleObjectives(battleDetails[b.id]) }));
const cityNames = ['Arena Square', 'Open Market', 'City District', 'Upper Temple Road', 'Lower Temple Road', 'Wealthy District', 'Entertainment District', 'Stables Passage', 'Harbor', 'Slums'];
const city = { width: activity.city.width, height: activity.city.height, pins: activity.city.points.map((p, i) => ({ id: `capital-${i}`, name: cityNames[i], native: '', x: p.x, y: p.y, type: 0, items: [], quests: quests.filter(q => q.cityPlaces.includes(`capital-${i}`)).map(q => q.id), groups: [], pools: [] })) };
addAnnaShop(routes);
const licenses = buildLicenseGuide(routes, read('dietrich-routing.json'));
const result = { version: 5, width: world.img.W, height: world.img.H, types, routes, items, quests, chapters, battles, city, licenses };
fs.writeFileSync(path.join(output, 'data.json'), JSON.stringify(result));
fs.writeFileSync(path.join(output, 'asset-manifest.json'), JSON.stringify(Object.fromEntries(assets), null, 2) + '\n');
console.log(`Built ${routes.length} routes, ${items.length} items, ${quests.length} side quests and ${chapters.length} chapter entries.`);
