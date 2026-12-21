import { escape as e, matchesSearch } from './catalog.js';

const sellerCache = new WeakMap();
const gradeCodes = ['I', 'II', 'III'];
const gradeColors = ['#28765f', '#79539c', '#956b22'];
export function licenseGrade(catalog, id) {
  const index = catalog.data.licenses.items.indexOf(id);
  return { ...catalog.items.get(id), code: gradeCodes[index], color: gradeColors[index], tier: index + 1 };
}
const gradeBadge = grade => `<span class="map-license-grade grade-${grade.tier}" title="${e(grade.name)}"><b>${grade.code}</b>${e(grade.name)}</span>`;

export function licenseSellers(catalog, route, itemId = 'all') {
  if (!sellerCache.has(catalog)) sellerCache.set(catalog, new Map());
  const cache = sellerCache.get(catalog), key = `${route}:${itemId}`;
  if (cache.has(key)) return cache.get(key);
  const guide = catalog.data.licenses?.routes[route];
  const openings = new Map((guide?.openings || []).map(entry => [entry.native, entry]));
  const ids = itemId === 'all' ? catalog.data.licenses.items : [itemId];
  const sellers = (catalog.routes.get(route)?.pins || []).flatMap(pin => {
    const offers = (pin.offers || []).filter(offer => ids.includes(offer.id) && !offer.costs.length);
    const pending = itemId === 'all' && !offers.length ? guide?.unresolved?.find(record => record.native === pin.native) : null;
    if (!offers.length && !pending) return [];
    const grades = ids.filter(id => offers.some(offer => offer.id === id)).map(id => ({ ...licenseGrade(catalog, id), offers: offers.filter(offer => offer.id === id) }));
    const opening = openings.get(pin.native);
    const chapter = opening ? Math.max(opening.chapter, offers.length ? Math.min(...offers.map(o => o.fromChapter || 0)) : 0) : null;
    return [{ pin, offers, grades, chapter, estimated: !!opening?.estimated, pending: pending || null }];
  }).sort((a, b) => (a.chapter ?? Infinity) - (b.chapter ?? Infinity) || a.pin.name.localeCompare(b.pin.name, 'en'));
  cache.set(key, sellers);
  return sellers;
}

export function earliestLicenseChapter(catalog, route, itemId) {
  return licenseSellers(catalog, route, itemId).find(seller => !seller.pending && seller.chapter !== null)?.chapter ?? null;
}

export function availableLicenseSellers(catalog, route, itemId, chapter, query = '') {
  return licenseSellers(catalog, route, itemId).flatMap(seller => {
    if (chapter !== 'all' && (seller.chapter === null || seller.chapter > Number(chapter))) return [];
    // Dagsion adds higher grades later. Keep the cached full inventory intact.
    const offers = chapter === 'all' ? seller.offers : seller.offers.filter(o => !o.fromChapter || o.fromChapter <= Number(chapter));
    const grades = seller.grades.map(g => ({ ...g, offers: g.offers.filter(o => offers.includes(o)) })).filter(g => g.offers.length);
    const text = [seller.pin.name, ...grades.map(g => g.name), ...offers.map(o => o.shop)].join(' ');
    return matchesSearch(text, query) ? [{ ...seller, offers, grades }] : [];
  });
}

export function licenseMapBadges(sellers) {
  return new Map(sellers.map(seller => [seller.pin.id, seller.pending ? [{ code: '?', color: '#8c713f' }] : seller.grades.map(({ code, color }) => ({ code, color }))]));
}

export function licenseControls(catalog, route, itemId, chapter) {
  const { data, items } = catalog, guide = data.licenses?.routes[route];
  const earliest = earliestLicenseChapter(catalog, route, itemId);
  return `<label>Licenses<select id="map-license-type" aria-label="License grade"><option value="all" ${itemId === 'all' ? 'selected' : ''}>All three licenses</option>${data.licenses.items.map(id => `<option value="${e(id)}" ${id === itemId ? 'selected' : ''}>${e(items.get(id).name)}</option>`).join('')}</select></label>
    <div class="map-license-chapter"><label>Available by<select id="map-license-chapter" aria-label="Purchase chapter"><option value="all" ${chapter === 'all' ? 'selected' : ''}>All recorded locations</option>${guide ? guide.turns.map((_, index) => `<option value="${index + 1}" ${Number(chapter) === index + 1 ? 'selected' : ''}>Chapter ${index + 1}</option>`).join('') : ''}</select></label><button data-map-license-earliest ${earliest === null ? 'disabled' : ''} title="Show the first listed chapter">${route === 'dietrich' ? 'Earliest est.' : 'Earliest'}${earliest === null ? '' : ` · ${earliest}`}</button></div>
    <div class="map-license-legend">${data.licenses.items.map(id => gradeBadge(licenseGrade(catalog, id))).join('')}${guide?.unresolved?.length ? '<small>? · Purchase recorded, grade unverified</small>' : ''}</div>
    <p>${guide ? `${e(catalog.routes.get(route).name)} · Part ${guide.part} · ${e(guide.basis)}` : 'Chapter access is not verified for this route.'}</p>`;
}

const stockText = offer => offer.stock === 'unlimited' ? 'Unlimited stock' : Number.isFinite(offer.stock) ?
  `Stock ${offer.stock}${offer.restock ? ' · +' + offer.restock + '/chapter' : ''}${offer.fromChapter ? ' · Ch. ' + offer.fromChapter + '+' : ''}` : 'Stock not listed';
const offerTerms = offer => `${e(offer.shop)} · ${offer.price === null ? 'Price not listed' : offer.price.toLocaleString('en-US') + ' G'} · ${stockText(offer)}${offer.renown ? ` · Renown ${offer.renown}` : ''}`;
export function licenseResults(sellers, chapter, active) {
  return sellers.map(({ pin, grades, chapter: first, estimated, pending }) => `<button class="map-license-seller ${active === pin.id ? 'active' : ''}" data-map-license-place="${e(pin.id)}" aria-pressed="${active === pin.id}"><span class="map-license-seller-title"><strong>${e(pin.name)}</strong>${first !== null ? `<span class="map-badge ${first === Number(chapter) ? 'new' : ''}">${first === Number(chapter) ? 'New · ' : ''}${estimated ? 'Est. ' : ''}Ch. ${first}</span>` : ''}</span>${grades.map(grade => `<span class="map-license-offer">${gradeBadge(grade)}${grade.offers.map(offer => `<small>${offerTerms(offer)}</small>`).join('')}</span>`).join('')}${pending ? `<span class="map-license-unverified">? · ${e(pending.note)}</span>` : ''}${first === null ? '<span class="map-license-stock">Chapter not verified</span>' : ''}</button>`).join('');
}

export function licenseSummary(catalog, route, itemId, chapter, query = '') {
  const guide = catalog.data.licenses?.routes[route];
  const sellers = availableLicenseSellers(catalog, route, itemId, chapter, query);
  const pending = sellers.filter(seller => seller.pending).length;
  const unknown = licenseSellers(catalog, route, itemId).filter(seller => seller.chapter === null).length;
  const unresolved = itemId === 'all' ? [] : (guide?.unresolved || []).filter(record => chapter === 'all' || record.chapter <= Number(chapter));
  return `<div class="map-license-summary"><strong>${sellers.length} location${sellers.length === 1 ? '' : 's'}${pending ? ` · ${pending} unverified` : ''}</strong>${guide && chapter !== 'all' ? `<span>Chapter ${chapter} · ${guide.turns[Number(chapter) - 1]} free-action turns</span>` : ''}<small>${route === 'dietrich' ? 'Market chapters depend on road access and Renown. Bladesong can open roads earlier. Exams start in Ch. 5.' : (chapter === 'all' ? 'All recorded chapters. ' : '') + 'Locations stay highlighted.'}</small></div>${guide ? `<details class="map-license-schedule"><summary>Chapter overview · 1–12</summary><table><thead><tr><th>Chapter</th><th>Turns</th>${catalog.data.licenses.items.map(id => `<th title="${e(catalog.items.get(id).name)}">${licenseGrade(catalog, id).code}</th>`).join('')}</tr></thead><tbody>${guide.turns.map((turns, i) => `<tr class="${Number(chapter) === i + 1 ? 'active' : ''}"><td><button data-map-license-chapter="${i + 1}" aria-label="Show purchase locations by chapter ${i + 1}">Ch. ${i + 1}</button></td><td>${turns}</td>${catalog.data.licenses.items.map(id => `<td>${availableLicenseSellers(catalog, route, id, String(i + 1)).length}</td>`).join('')}</tr>`).join('')}</tbody></table><p>Counts show selling locations for each grade. Stock is capped at the listed amount.</p></details>` : ''}${unknown && chapter !== 'all' ? `<button class="map-load-more" data-map-license-all>${unknown} more location${unknown === 1 ? '' : 's'} · chapter not verified</button>` : ''}${unresolved.length ? `<details class="map-license-pending"><summary>Purchase records to verify</summary>${unresolved.map(record => `<p><strong>${e(catalog.routes.get(route).pins.find(pin => pin.native === record.native)?.name || '')} · Ch. ${record.chapter}</strong><span>${e(record.note)}</span></p>`).join('')}</details>` : ''}`;
}

export function licenseSellerDetails(seller, catalog) {
  const { pin, chapter, pending, estimated } = seller;
  return `<div class="map-detail-heading"><span class="map-detail-type">LICENSE PURCHASE</span><button data-map-close aria-label="Close details">×</button></div><div class="map-detail-title"><img src="${e(catalog.data.types[pin.type].icon)}" alt=""><h2>${e(pin.name)}</h2></div>${chapter !== null ? `<p class="map-license-access">${estimated ? 'Estimated access' : pin.offers.some(o => o.fromChapter) ? 'Vendor opens' : 'First recorded access'} · Part I, Chapter ${chapter}</p>` : '<p class="map-license-access">Purchase chapter not yet verified</p>'}${pending ? `<p class="map-license-unverified">${e(pending.note)}</p>` : ''}${catalog.data.licenses.items.map(id => {
    const item = licenseGrade(catalog, id), offers = pin.offers.filter(offer => offer.id === id && !offer.costs.length);
    return `<section class="map-license-detail-grade"><h3><img src="${e(item.icon)}" alt="">${gradeBadge(item)}</h3>${offers.length ? offers.map(offer => `<p class="map-license-access">${offerTerms(offer)}</p>`).join('') : `<p class="map-license-access">${pending ? 'Sale details not verified' : 'No sale recorded at this location'}</p>`}</section>`;
  }).join('')}<p class="map-license-access">Road access and shop conditions still apply. Missing records do not confirm that an item is unavailable.</p><button class="map-load-more" data-map-place="${e(pin.id)}">View location details</button>`;
}
