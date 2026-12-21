import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCatalog } from '../dist/features/map/catalog.js';
import { licenseSellers, earliestLicenseChapter, availableLicenseSellers, licenseControls, licenseResults, licenseSummary, licenseSellerDetails, licenseMapBadges } from '../dist/features/map/licenses.js';

const data = JSON.parse(fs.readFileSync(new URL('../dist/map/data.json', import.meta.url)));
const catalog = createCatalog(data), [beginner, specialty, advanced] = data.licenses.items;
const dietrich = (item, chapter) => availableLicenseSellers(catalog, 'dietrich', item, String(chapter));
const marketNames = (item, chapter) => dietrich(item, chapter).map(s=>s.pin.name).sort();
assert.equal(dietrich('all','all').length,11);
assert.deepEqual(marketNames('all',3),[]);
assert.deepEqual(marketNames(beginner,4),['Dagsion','Raivo Port','Regia']);
assert.deepEqual(marketNames(specialty,4),['Raivo Port','Regia']);
assert.deepEqual(marketNames(advanced,5),['Megaira']);
assert.deepEqual(marketNames(advanced,10),['Dagsion','Megaira']);
assert.ok(marketNames(beginner,5).includes('Alecto'));
assert.ok(marketNames(beginner,8).includes('Orens'));
assert.ok(!marketNames(specialty,8).includes('Kassite'));
assert.equal(dietrich(beginner,8).length,9);
assert.equal(dietrich(specialty,8).length,10);
assert.equal(earliestLicenseChapter(catalog,'dietrich',advanced),5);
for(const [ch,codes] of [[4,['I']],[6,['I','II']],[10,['I','II','III']],[5,['I']]]){
  const sellers=dietrich('all',ch),capital=sellers.find(s=>s.pin.name==='Dagsion');
  assert.deepEqual(licenseMapBadges(sellers).get(capital.pin.id).map(b=>b.code),codes);
  assert.deepEqual(capital.offers.map(o=>o.restock),[3,2,1].slice(0,codes.length));
}
assert.match(licenseSummary(catalog,'dietrich',beginner,'8'),/120 free-action turns/);
assert.match(licenseResults(dietrich('all',8),'8'),/Renown 6/);
for(const seller of dietrich('all','all')){
  assert.equal(seller.estimated,seller.pin.name!=='Dagsion');
  for(const o of seller.offers){
    assert.ok(o.stock>=o.restock&&o.restock>0);
    assert.ok(catalog.locations.get('dietrich').get(o.id).includes(seller.pin));
  }
}
const names = (item, chapter) => availableLicenseSellers(catalog, 'leda', item, String(chapter)).map(seller => seller.pin.name).sort();
assert.deepEqual(names(beginner, 3), []);
assert.deepEqual(names(beginner, 4), ['Grand Aragon', 'Regia']);
assert.deepEqual(names(specialty, 4), ['Grand Aragon', 'Regia']);
assert.deepEqual(names(beginner, 5), ['Alecto', 'Grand Aragon', 'Raivo Port', 'Regia']);
assert.ok(names(beginner, 7).includes('Kassite'));
assert.ok(!names(specialty, 7).includes('Kassite'), 'Beginner-only shops must not be included for Specialty Licenses');
assert.deepEqual(names(advanced, 8), []);
assert.deepEqual(names(advanced, 9), ['Megaira']);
assert.ok(names(beginner, 9).includes('Orens'));
assert.equal(earliestLicenseChapter(catalog, 'leda', beginner), 4);
assert.equal(earliestLicenseChapter(catalog, 'leda', advanced), 9);
assert.equal(earliestLicenseChapter(catalog, 'kai', beginner), null, 'Do not transfer Leda chapter records to other routes');
assert.ok(licenseSellers(catalog, 'leda', specialty).some(seller => seller.chapter === null));
assert.equal(availableLicenseSellers(catalog, 'leda', beginner, '9', 'regia').length, 1);
const regia = availableLicenseSellers(catalog, 'leda', beginner, '4').find(seller => seller.pin.name === 'Regia');
assert.equal(regia.offers[0].price, 150);
assert.equal(regia.offers[0].stock, null, 'An unspecified stock must not turn into zero or an invented quantity');
assert.match(licenseResults([regia], '4', regia.pin.id), /Stock not listed/);
const unresolved = licenseSummary(catalog, 'leda', beginner, '5');
assert.match(unresolved, /Dagsion/);
assert.match(unresolved, /grades and stock not yet verified/);
const all = licenseSellers(catalog, 'leda', 'all');
const union = new Set(data.licenses.items.flatMap(id => licenseSellers(catalog, 'leda', id).map(seller => seller.pin.id)));
assert.equal(union.size, 10);
assert.equal(all.length, 11, 'Show all confirmed sellers and the recorded purchase point awaiting verification');
assert.equal(new Set(all.map(seller => seller.pin.id)).size, all.length, 'Each location appears once across all three grades');
assert.deepEqual(new Set(all.filter(seller => !seller.pending).map(seller => seller.pin.id)), union);
const megaira = all.find(seller => seller.pin.name === 'Megaira');
assert.deepEqual(megaira.grades.map(grade => grade.id), data.licenses.items);
const pending = all.find(seller => seller.pin.name === 'Dagsion');
assert.ok(pending.pending);
assert.deepEqual(pending.offers, []);
assert.deepEqual(pending.grades, [], 'A purchase record without grade information must not imply all three licenses are sold');
const badges = licenseMapBadges(all);
assert.deepEqual(badges.get(megaira.pin.id).map(badge => badge.code), ['I', 'II', 'III']);
assert.deepEqual(badges.get(pending.pin.id).map(badge => badge.code), ['?']);
assert.deepEqual(names('all', 4), ['Grand Aragon', 'Regia']);
assert.ok(!names('all', 9).includes('Breston'), 'Unknown chapter access is excluded only when the user explicitly filters chapters');
assert.ok(all.some(seller => seller.pin.name === 'Breston'));
assert.match(licenseControls(catalog, 'leda', 'all', 'all'), /value="all" selected>All three licenses/);
assert.match(licenseControls(catalog, 'leda', 'all', 'all'), /value="all" selected>All recorded locations/);
const regiaDetails = licenseSellerDetails(regia, catalog);
for (const id of data.licenses.items) assert.ok(regiaDetails.includes(catalog.items.get(id).name), 'Details always include the status of all three grades');
assert.match(regiaDetails, /No sale recorded/);
assert.match(licenseSellerDetails(pending, catalog), /Sale details not verified/);
assert.match(licenseSummary(catalog, 'leda', 'all', 'all'), /11 locations · 1 unverified/);
for (const route of data.routes) for (const id of ['all', ...data.licenses.items]) {
  for (const chapter of ['all', '1', '4', '9', '12']) {
    const rendered = licenseControls(catalog, route.id, id, chapter) + licenseResults(licenseSellers(catalog, route.id, id), chapter) + licenseSummary(catalog, route.id, id, chapter);
    assert.doesNotMatch(rendered, /undefined|NaN/);
    assert.doesNotMatch(rendered.replace(/(?:data-[\w-]+|value)="[^"]*"/g, ''), /[\u3040-\u30ff\u3400-\u9fff]/u);
  }
  for (const seller of licenseSellers(catalog, route.id, id)) assert.doesNotMatch(licenseSellerDetails(seller, catalog), /undefined|NaN/);
}
console.log('License guide: unified three-grade locations, pending records, distinct map badges, chapter filtering, prices, unknown stock and route isolation passed.');
