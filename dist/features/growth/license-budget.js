import { classes } from '../../data.js';
import { prepareSteps } from '../../plan-model.js';
import { escape as e } from '../map/catalog.js';
import { availableLicenseSellers } from '../map/licenses.js';

export const licenseGrades = [
  { key: 'beginner', id: 'IID_下級資格手形', name: 'Beginner License', icon: './map/icons/item-055.png' },
  { key: 'specialty', id: 'IID_中級資格手形', name: 'Specialty License', icon: './map/icons/item-055.png' },
  { key: 'advanced', id: 'IID_上級資格手形', name: 'Advanced License', icon: './map/icons/item-056.png' },
  { key: 'master', id: 'IID_最上級資格手形', name: 'Master License', icon: './map/icons/item-056.png' },
  { key: 'elephant', id: 'IID_戦象兵資格手形', name: 'Elephant License', icon: './map/icons/item-057.png' },
  { key: 'dancer', id: 'IID_踊り子資格手形', name: "Dancer's Necklace", icon: './map/icons/item-057.png' },
  { key: 'other', id: '', name: 'Other class certifications' }
];
const jobs = new Map(classes.map(job => [job.id, job]));
const tiers = { '初级': 'beginner', '中级': 'specialty', '上级': 'advanced', '最上级': 'master' };
const routeIds = { '凯伊': 'kai', '迪托利希': 'dietrich', '狄托利希': 'dietrich', '赛奥朵拉': 'theodora', '蕾达': 'leda' };
export function licenseRoute(route) {
  const value = String(route || '').trim().toLowerCase();
  if (Object.hasOwn(routeIds, value)) return routeIds[value];
  return Object.values(routeIds).includes(value) ? value : '';
}

// One exam is one ticket, including when that exam also changes class.
export function planLicenseBudget(source) {
  const plan = structuredClone(source);
  prepareSteps(plan);
  let previous = plan.classId;
  const costs = [];
  const totals = Object.fromEntries(licenseGrades.map(grade => [grade.key, { total: 0, completed: 0, remaining: 0, skips: 0, changes: 0 }]));
  for (const [index, step] of plan.steps.entries()) {
    const changed = step.classId !== previous;
    previous = step.classId;
    if (step.kind !== 'exam') continue;
    let grade = 'beginner';
    if (changed) {
      grade = step.classId === 'JID_踊り子' ? 'dancer' : step.classId.startsWith('JID_戦象兵') ? 'elephant' : tiers[jobs.get(step.classId)?.tier] || 'other';
    }
    const entry = totals[grade];
    entry.total++;
    entry[step.completed ? 'completed' : 'remaining']++;
    entry[changed ? 'changes' : 'skips']++;
    costs.push({ index, grade, completed: step.completed === true, changed });
  }
  return { totals, costs };
}

export function licenseNeedHTML(budget, indexes = null) {
  return licenseGrades.map(grade => {
    const count = indexes ? budget.costs.filter(cost => cost.grade === grade.key && indexes.includes(cost.index)).length : budget.totals[grade.key].total;
    return count || !indexes && ['beginner', 'specialty'].includes(grade.key) ? `<span class="license-need license-${grade.key}">${grade.icon ? `<img src="${grade.icon}" alt="" width="15" height="15" loading="lazy" decoding="async" draggable="false">` : ''}<strong>${count}</strong> ${e(grade.name)}</span>` : '';
  }).join('');
}

export function chapterLicenseSupply(catalog, records, route, chapter, grade) {
  const record = records?.[route]?.[chapter]?.[grade.key];
  if (record && Number.isInteger(record.quantity) && record.quantity >= 0) {
    return { quantity: record.quantity, atLeast: record.atLeast === true, source: 'Your record' };
  }
  const recorded = catalog?.data.licenses?.routes[route]?.supply?.[grade.id]?.[chapter];
  if (recorded && Number.isInteger(recorded.quantity) && recorded.quantity >= 0) return { ...recorded, source: 'Recorded chapter supply' };
  // Prices, number of shops, and chapter access do not establish quantities or restocks.
  return { quantity: null, atLeast: false, source: 'Quantity not verified' };
}

export function compareLicenseSupply(required, supply) {
  if (!required) return { state: 'enough', text: 'Not needed' };
  if (supply.quantity === null) return { state: 'unknown', text: 'Quantity needed' };
  const gap = Math.max(0, required - supply.quantity);
  if (!gap) return { state: 'enough', text: `Enough · ${supply.atLeast ? 'at least ' : ''}${supply.quantity - required} spare` };
  return supply.atLeast ? { state: 'unknown', text: `Up to ${gap} more · verify stock` } : { state: 'short', text: `Need ${gap} more` };
}

export function setChapterLicenseSupply(state, route, chapter, grade, value, atLeast = false) {
  if (!licenseRoute(route) || !Number.isInteger(chapter) || chapter < 1 || chapter > 12 || !licenseGrades.some(item => item.key === grade)) return false;
  if (value !== '' && (!Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > 99999)) return false;
  state.licenseSupply ||= {};
  state.licenseSupply[route] ||= {};
  state.licenseSupply[route][chapter] ||= {};
  if (value === '') delete state.licenseSupply[route][chapter][grade];
  else state.licenseSupply[route][chapter][grade] = { quantity: Number(value), atLeast };
  return true;
}

export function licenseBudgetHTML(plan, catalog, records, { route = '', chapter = 4 } = {}) {
  const budget = planLicenseBudget(plan);
  const grades = licenseGrades.filter(grade => ['beginner', 'specialty'].includes(grade.key) || budget.totals[grade.key].total);
  const cards = grades.map(grade => {
    const need = budget.totals[grade.key], supply = chapterLicenseSupply(catalog, records, route, chapter, grade), comparison = compareLicenseSupply(need.total, supply);
    return `<div class="license-budget-card license-${grade.key}"><span>${e(grade.name)}</span><strong>${need.total}<small> required</small></strong><small>${need.skips} skips · ${need.changes} class changes</small><small>${need.completed} done · ${need.remaining} remaining</small>${route ? `<span class="license-comparison ${comparison.state}">Ch. ${chapter}: ${e(comparison.text)}</span>` : ''}</div>`;
  }).join('');
  const chapterRows = Array.from({ length: 12 }, (_, index) => {
    const ch = index + 1;
    const cells = grades.map(grade => {
      const supply = chapterLicenseSupply(catalog, records, route, ch, grade), comparison = compareLicenseSupply(budget.totals[grade.key].total, supply);
      const sellers = catalog && grade.id ? availableLicenseSellers(catalog, route, grade.id, String(ch)) : [];
      return `<td><div class="license-supply-entry"><input type="number" min="0" max="99999" step="1" value="${supply.quantity ?? ''}" placeholder="Unknown" data-license-quantity="${grade.key}" data-chapter="${ch}" aria-label="Chapter ${ch} ${e(grade.name)} available quantity"><label><input type="checkbox" data-license-lower-bound="${grade.key}" data-chapter="${ch}" ${supply.atLeast ? 'checked' : ''}>At least</label></div><span class="license-comparison ${comparison.state}">${e(comparison.text)}</span><small>${e(supply.source)}</small>${sellers.length ? `<small class="license-sellers">${sellers.map(seller => e(seller.pin.name) + (seller.estimated ? ' *' : '')).join(' · ')}</small>` : ''}</td>`;
    }).join('');
    return `<tr ${ch === Number(chapter) ? 'class="active"' : ''}><th scope="row">Ch. ${ch}</th>${cells}</tr>`;
  }).join('');
  return `<div class="license-budget-heading"><h2>License budget</h2><div>${route?`<button class="btn small" data-page="map" data-license-map="${e(route)}" data-compare-chapter="${chapter}">View sellers on map</button>`:''}<label>Route<select data-license-route aria-label="License supply route"><option value="">Choose route</option>${[['kai', 'Cai'], ['dietrich', 'Dietrich'], ['theodora', 'Theodora'], ['leda', 'Leda']].map(([id, name]) => `<option value="${id}" ${route === id ? 'selected' : ''}>${name}</option>`).join('')}</select></label><label>Compare chapter<select data-license-chapter aria-label="License comparison chapter">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${Number(chapter) === i + 1 ? 'selected' : ''}>Ch. ${i + 1}</option>`).join('')}</select></label></div></div>
    <div class="license-budget-cards">${cards}</div><p class="license-budget-note">Each ordinary skip uses 1 Beginner License. Class changes use the destination class license once, including the bound skip.</p>
    ${route ? `<details class="license-supply-details"><summary>Chapter supply & shortfall · 1–12</summary><p>Compare each chapter's obtainable quantity against the full plan demand. Chapters are not added together. Unknown quantities stay blank; enter or correct each grade separately. Saved for this route across plans.</p>${route === 'dietrich' ? '<p>* Market access is estimated from road Renown. See Map → Dietrich → Licenses for stock and restocks.</p>' : ''}${plan.phase ? '<p>Chapter records below cover Part I only; Part III supply is not verified.</p>' : ''}<div class="license-table-scroll"><table><thead><tr><th>Chapter</th>${grades.map(grade => `<th>${e(grade.name)}<small>${budget.totals[grade.key].total} required</small></th>`).join('')}</tr></thead><tbody>${chapterRows}</tbody></table></div></details>` : '<p class="license-budget-note">Choose a route to compare chapter supply.</p>'}`;
}
