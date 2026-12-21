import assert from 'node:assert/strict';
import fs from 'node:fs';
import { classes, characters } from '../dist/data.js';
import { createPlan, prepareSteps, simulatePlan } from '../dist/plan-model.js';
import { planLicenseBudget, licenseNeedHTML, licenseGrades, licenseRoute, chapterLicenseSupply, compareLicenseSupply, setChapterLicenseSupply, licenseBudgetHTML } from '../dist/features/growth/license-budget.js';
import { createCatalog } from '../dist/features/map/catalog.js';
import { createHistory, journalSnapshot, restoreJournal } from '../dist/features/history.js';

const classId = name => classes.find(job => job.en === name).id;
const character = characters.find(character => character.en === 'Leda');
const plan = createPlan({characterId:character.id,classId:classId('Civilian'),level:1,minimum:2,phase:0,stats:character.base,route:'蕾达'}, {id:'budget-test',targetLevel:4,seed:'0x1234',steps:[
  {kind:'level',classEdited:true,classId:classId('Hunter')},
  {kind:'exam'},
  {kind:'level',classEdited:true,classId:classId('Brigand')},
  {kind:'exam'},
  {kind:'level'},
  {kind:'level',classEdited:true,classId:classId('Warrior')},
  {kind:'exam'}
]});
const original = JSON.stringify(plan);
let budget = planLicenseBudget(plan);
assert.equal(JSON.stringify(plan),original,'Counting cannot mutate source plans');
assert.equal(budget.totals.beginner.total,4,'Three ordinary skips plus one beginner class change');
assert.equal(budget.totals.specialty.total,1,'Intermediate class change costs one Specialty License');
assert.equal(budget.totals.advanced.total,1,'Advanced class changes stay separate');
assert.equal(budget.costs.length,6,'Class-bound skips must not double-charge');
assert.equal(budget.costs.find(cost=>cost.index===3).grade,'beginner','A skip in an intermediate class still uses a beginner license');
assert.equal(budget.costs.find(cost=>cost.index===6).grade,'beginner','A skip in an advanced class still uses a beginner license');
prepareSteps(plan);
plan.steps[2].completed=true;
plan.steps[3].completed=true;
budget=planLicenseBudget(plan);
assert.equal(budget.totals.specialty.completed,1);
assert.equal(budget.totals.specialty.remaining,0);
assert.equal(budget.totals.beginner.total,4,'Completion does not reduce full-plan demand');
assert.equal(budget.totals.beginner.remaining,3);
assert.match(licenseNeedHTML(budget,[2,3]),/1<\/strong> Beginner License/);
assert.match(licenseNeedHTML(budget,[2,3]),/1<\/strong> Specialty License/);
const originalFetch=globalThis.fetch;
try {
  globalThis.fetch=async url=>new Response(fs.readFileSync(url));
  const baseline=await simulatePlan(structuredClone(plan));
  planLicenseBudget(plan);
  assert.deepEqual(await simulatePlan(structuredClone(plan)),baseline,'Budget calculations do not consume RNG');
} finally { globalThis.fetch=originalFetch; }
const data=JSON.parse(fs.readFileSync(new URL('../dist/map/data.json',import.meta.url)));
const catalog=createCatalog(data),beginner=licenseGrades[0],specialty=licenseGrades[1];
assert.equal(licenseRoute('蕾达'),'leda');
assert.equal(licenseRoute('unknown'),'');
assert.equal(chapterLicenseSupply(catalog,{},'leda',4,beginner).quantity,null,'Seller count is not inventory');
assert.equal(compareLicenseSupply(4,{quantity:null}).state,'unknown');
assert.equal(compareLicenseSupply(0,{quantity:null}).text,'Not needed');
assert.deepEqual(compareLicenseSupply(7,{quantity:6,atLeast:false}),{state:'short',text:'Need 1 more'});
assert.equal(compareLicenseSupply(7,{quantity:6,atLeast:true}).state,'unknown','A lower bound cannot prove shortage');
assert.equal(compareLicenseSupply(5,{quantity:6,atLeast:true}).state,'enough');
const state={lists:[],people:[],groups:[],entries:[],plans:[plan],growth:{},licenseSupply:{}};
const history=createHistory();history.register('journal',journalSnapshot(state),value=>restoreJournal(state,value));
assert.equal(setChapterLicenseSupply(state,'leda',4,'beginner','6',true),true);
history.record('journal',journalSnapshot(state));
assert.equal(chapterLicenseSupply(catalog,state.licenseSupply,'leda',4,beginner).quantity,6);
assert.equal(chapterLicenseSupply(catalog,state.licenseSupply,'leda',4,specialty).quantity,null,'Never share quantities across grades');
assert.equal(chapterLicenseSupply(catalog,state.licenseSupply,'kai',4,beginner).quantity,null,'Never share route quantities');
assert.equal(chapterLicenseSupply(catalog,state.licenseSupply,'leda',5,beginner).quantity,null,'Never invent chapter restocking');
history.undo();assert.deepEqual(state.licenseSupply,{});
history.redo();assert.equal(state.licenseSupply.leda[4].beginner.quantity,6);
assert.equal(setChapterLicenseSupply(state,'leda',4,'beginner','-1'),false);
assert.equal(setChapterLicenseSupply(state,'leda',4,'beginner','1.5'),false);
assert.equal(setChapterLicenseSupply(state,'leda',0,'beginner','6'),false);
assert.equal(setChapterLicenseSupply(state,'leda',4,'beginner','0'),true);
assert.equal(chapterLicenseSupply(catalog,state.licenseSupply,'leda',4,beginner).quantity,0,'Known zero remains different from unknown');
assert.equal(setChapterLicenseSupply(state,'leda',4,'beginner',''),true);
assert.equal(chapterLicenseSupply(catalog,state.licenseSupply,'leda',4,beginner).quantity,null);
setChapterLicenseSupply(state,'leda',9,'specialty','8');
const saved=JSON.parse(JSON.stringify(state));
assert.equal(chapterLicenseSupply(catalog,saved.licenseSupply,'leda',9,specialty).quantity,8);
const html=licenseBudgetHTML(plan,catalog,saved.licenseSupply,{route:'leda',chapter:9});
assert.match(html,/Specialty License/);
assert.match(html,/Regia/);
assert.match(html,/7 spare/);
assert.equal((html.match(/<tr/g)||[]).length,13);
assert.doesNotMatch(html,/undefined|NaN/);
assert.match(licenseBudgetHTML(plan,null,{},{}),/Choose a route/);
console.log('License budget: grade-specific class costs, beginner skips, no double-counting, completion, RNG parity, unknown/lower-bound supply, route isolation, chapter comparison and saved history passed.');
