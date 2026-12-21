const shopNames = { 武器店: 'Weapon shop', 道具店: 'Item shop', 市场: 'Market', 旺达尔商会: 'Trade', 安娜的秘密商店: "Anna’s Secret Shop", 旅行商人: 'Traveling merchant' };
const normalizedName = name => name.replace(/[•・]/g, '·');

export function createItemLookup(translations, materials, validIds) {
  const lookup = new Map();
  for (const [id, text] of Object.entries(translations)) {
    if (validIds.has(id) && !lookup.has(normalizedName(text.name))) lookup.set(normalizedName(text.name), id);
  }
  for (const material of materials) if (validIds.has(material.jp)) lookup.set(material.zh, material.jp);
  for (const [name, id] of Object.entries({ '档案B': 'IID_アーカイヴβ', '重装指南书': 'IID_重装術書', '拉兰': 'IID_ラーラン', '托巴里纳拉': 'IID_トバリナラ', '蜂蜜烤点心': 'IID_蜂蜜入り焼き菓子', '百药之草': 'IID_百薬の雫' })) {
    if (!validIds.has(id)) throw new Error(`Missing item translation: ${id}`);
    lookup.set(name, id);
  }
  return lookup;
}

export function shopOffers(description, lookup) {
  const offers = [];
  let shop;
  for (const line of (description || '').split('\n')) {
    const heading = line.match(/^【(.+)】$/);
    if (heading) { shop = shopNames[heading[1]]; continue; }
    if (!shop || !line.startsWith('・')) continue;
    const [name, terms = ''] = line.slice(1).split('｜');
    const id = lookup.get(normalizedName(name.trim()));
    if (!id) throw new Error(`Unmapped shop item: ${name}`);
    const costs = terms.startsWith('交换：') ? terms.slice(3).split('；')[0].split('＋').map(cost => {
      const match = cost.match(/^(.+)×(\d+)$/);
      const itemId = lookup.get(match?.[1]);
      if (!itemId) throw new Error(`Unmapped trade cost: ${cost}`);
      return { id: itemId, count: Number(match[2]) };
    }) : [];
    const price = terms.match(/^(\d+)G/), stock = terms.match(/库存(∞|\d+)/), renown = terms.match(/名声(\d+)起售/);
    offers.push({ id, shop, price: price ? Number(price[1]) : null, stock: stock ? stock[1] === '∞' ? 'unlimited' : Number(stock[1]) : null, renown: renown ? Number(renown[1]) : null, costs });
  }
  return offers;
}

export function mountEncounters(place, route, itemIds, questIds) {
  if (!['kai', 'salvation'].includes(route)) return [];
  return (place?.extras?.animals || []).map(record => {
    const fields = record.source.fields;
    const entries = (fields['通常枠@40']?.items || []).map((id, i) => ({ id: `RID_${id}`, weight: fields['確率@56']?.items[i] ?? null, rare: false }));
    if (fields['レア枠@72']) entries.push({ id: `RID_${fields['レア枠@72']}`, weight: fields['レア_確率@80'], rare: true });
    for (const entry of entries) if (!itemIds.has(entry.id)) throw new Error(`Unmapped mount: ${entry.id}`);
    return { entries, quest: questIds.has(fields['対応サブクエスト@88']) ? fields['対応サブクエスト@88'] : null };
  });
}
