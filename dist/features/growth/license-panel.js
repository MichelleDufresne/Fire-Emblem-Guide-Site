import { loadCatalog } from '../map/catalog.js';
import { licenseBudgetHTML, licenseRoute, setChapterLicenseSupply } from './license-budget.js';

let catalog;
const revisions = new WeakMap();
export function renderLicensePanel(root, plan, state, save) {
  if (!root) return;
  const revision = {};
  revisions.set(root, revision);
  const route = licenseRoute(plan.licenseRoute || plan.route), chapter = plan.licenseChapter || 4;
  const expanded = root.querySelector('details')?.open || false;
  const focused = root.contains(document.activeElement) ? document.activeElement : null;
  const focusKey = focused && ['data-license-quantity', 'data-license-lower-bound', 'data-license-route', 'data-license-chapter'].find(key => focused.hasAttribute(key));
  const focusValue = focusKey && focused.getAttribute(focusKey), focusChapter = focused?.dataset.chapter;
  root.innerHTML = licenseBudgetHTML(plan, catalog, state.licenseSupply, { route, chapter });
  if (root.querySelector('details')) root.querySelector('details').open = expanded;
  if (focusKey) [...root.querySelectorAll(`[${focusKey}]`)].find(node => node.getAttribute(focusKey) === focusValue && node.dataset.chapter === focusChapter)?.focus({ preventScroll: true });
  root.onchange = event => {
    const target = event.target, ch = Number(target.dataset.chapter);
    if (target.hasAttribute('data-license-route')) plan.licenseRoute = target.value;
    else if (target.hasAttribute('data-license-chapter')) plan.licenseChapter = Number(target.value);
    else if (target.hasAttribute('data-license-quantity')) {
      if (!target.reportValidity()) return;
      const lowerBound = target.closest('td').querySelector('[data-license-lower-bound]').checked;
      if (!setChapterLicenseSupply(state, route, ch, target.dataset.licenseQuantity, target.value, lowerBound)) return;
    } else if (target.hasAttribute('data-license-lower-bound')) {
      const input = target.closest('td').querySelector('[data-license-quantity]');
      if (input.value === '') { target.checked = false; return; }
      if (!setChapterLicenseSupply(state, route, ch, target.dataset.licenseLowerBound, input.value, target.checked)) return;
    } else return;
    save();
    renderLicensePanel(root, plan, state, save);
  };
  if (!catalog) loadCatalog().then(value => {
    catalog = value;
    if (root.isConnected && revisions.get(root) === revision) renderLicensePanel(root, plan, state, save);
  }).catch(() => {}); // Quantity entry and demand calculation also work offline.
}
