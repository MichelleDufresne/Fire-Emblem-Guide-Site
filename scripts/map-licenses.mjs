const grades = ['IID_下級資格手形', 'IID_中級資格手形', 'IID_上級資格手形'];

// Minimum road renown from the Dietrich graph, starting at Dagsion. This is
// independent of travel time, quest gates and the chapter when renown is earned.
function roadAccess(graph) {
  const edges = graph.nodes.map(() => []);
  graph.edges.forEach(([a, b], i) => {
    const { need, directed, shape } = graph.edgeRules[i];
    if (!graph.native.segments[shape].visible || need == null) return;
    edges[a].push([b, need]);
    if (!directed) edges[b].push([a, need]);
  });
  const cost = Array(edges.length).fill(Infinity);
  cost[graph.start] = 0;
  const queue = [graph.start];
  for (const from of queue) {
    for (const [to, need] of edges[from]) {
      const next = Math.max(cost[from], need);
      if (next >= cost[to]) continue;
      cost[to] = next;
      queue.push(to);
    }
  }
  return native => cost[graph.native.nodeNames.indexOf(native)];
}

// Part I market stock and Dagsion shelf limits, per grade.
// https://yuphastemple.com/?item=beginner-license
// https://yuphastemple.com/?item=specialty-license
// https://yuphastemple.com/?item=advanced-license
// https://annasnotebook.net/guides/dietrich-walkthrough/
function dietrichGuide(route, graph) {
  const renownFor = roadAccess(graph);
  const markets = {
    'ライ・オーの港': [3, 1], 'レギアの町': [3, 1], '海都アレクトー': [3, 2],
    '王都メガエラ': [5, 3, 1], '領都カッシート': [2], '王都グラン・アラゴン': [3, 2],
    '城塞都市モンス': [3, 1], 'マオン城郭': [0, 3], '王都ブレストン': [0, 3], 'オレンスの町': [3, 1]
  };
  // First-playthrough planning estimates, matching Dietrich recruitment timing
  // for renown 3–6. Bladesong encounters can advance the actual thresholds.
  const chapterAtRank = [4, 4, 4, 5, 6, 7, 8];
  const openings = [];
  const orens = 'オレンスの町';
  if (!route.pins.some(p => p.native === orens)) {
    const [x, y] = graph.nodes[graph.native.nodeNames.indexOf(orens)];
    route.pins.push({ id: 'dietrich-guide-orens', native: orens, name: 'Orens', x, y, type: 1,
      items: [], offers: [], captures: [], travel: [], quests: [], groups: [], pools: [], chests: [] });
  }
  const capital = '帝都ダグシオン';
  for (const native of [capital, ...Object.keys(markets)]) {
    const pin = route.pins.find(p => p.native === native);
    const renown = renownFor(native);
    const chapter = chapterAtRank[renown];
    if (!pin || !chapter) throw Error('Missing Dietrich license access for ' + native);
    openings.push({ native, chapter, renown, estimated: native !== capital });
    const vendor = native === capital;
    const stock = vendor ? [5, 3, 2] : markets[native];
    stock.forEach((count, i) => {
      if (!count) return;
      const id = grades[i];
      const shop = vendor ? 'License vendor · Hightown' : 'Market';
      const offer = pin.offers.find(o => o.id === id && !o.costs.length);
      const fields = { stock: count, restock: vendor ? [3, 2, 1][i] : count, renown: renown || null };
      if (vendor) fields.fromChapter = [4, 6, 10][i];
      if (offer) Object.assign(offer, fields);
      else pin.offers.push({ id, shop, price: [300, 500, 3000][i], costs: [], ...fields });
      if (!pin.items.includes(id)) pin.items.push(id);
    });
  }
  return { part: 1, basis: 'Estimated from road renown', openings, turns: [0, 0, 0, 56, 76, 96, 64, 120, 160, 20, 116, 92] };
}

// Leda chapter access comes from the user's Part I travel record (2026-11-26).
// This is a first-recorded-access guide, not an exhaustive optimal-route proof.
// The supplied 6/17/15/20/28 totals do not identify a license grade, so they
// must not be copied into the stock of each of the three different items.
export function buildLicenseGuide(routes, dietrichRoads) {
  const openings = [
    ['レギアの町', 4], ['王都グラン・アラゴン', 4],
    ['帝都ダグシオン', 5], ['ライ・オーの港', 5], ['海都アレクトー', 5],
    ['城塞都市モンス', 7], ['領都カッシート', 7],
    ['オレンスの町', 9], ['王都メガエラ', 9]
  ];
  const leda = routes.find(route => route.id === 'leda');
  const orens = routes.find(route => route.id === 'kai').pins.find(pin => pin.native === 'オレンスの町');
  if (!leda.pins.some(pin => pin.native === orens.native)) {
    // Shared terrain coordinates and shop records; Leda access confirmed in
    // the supplied chapter-9 record. Do not copy Cai's quests or route IDs.
    leda.pins.push({ ...structuredClone(orens), id: 'leda-guide-orens', quests: [], travel: [], chests: [], groups: [], pools: [], captures: [], items: orens.offers.map(offer => offer.id) });
  }
  for (const [native] of openings) {
    if (!leda.pins.some(pin => pin.native === native)) throw new Error(`License guide place missing: ${native}`);
  }
  return {
    items: grades,
    source: 'https://fireemblem.top/en/maps',
    routes: { dietrich: dietrichGuide(routes.find(route => route.id === 'dietrich'), dietrichRoads),
      leda: { part: 1, basis: 'Recorded access',
      turns: [0, 0, 0, 58, 120, 76, 120, 36, 204, 68, 85, 80],
      unresolved: [{ native: '帝都ダグシオン', chapter: 5, note: 'Purchase recorded; license grades and stock not yet verified.' }],
      openings: openings.map(([native, chapter]) => ({ native, chapter })) } }
  };
}
