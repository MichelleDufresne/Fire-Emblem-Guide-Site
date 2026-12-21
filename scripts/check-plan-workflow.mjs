import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { characters, classes } from '../dist/data.js';
import { portraits } from '../dist/character-meta.js';
import { createPlan, applyPlanClass, prepareSteps, setPlanStepKind, simulatePlan } from '../dist/plan-model.js';
import { previewPlanClass } from '../dist/features/growth/class-preview.js';
import { markPlanSteps } from '../dist/features/growth/progress.js';
import { planActionGroups, planActionWindow } from '../dist/features/party/plans.js';
import { advancePlanFocus } from '../dist/features/party/plan-focus.js';
import { characterColors, characterAccent } from '../dist/features/party/character-colors.js';
import { createHistory, journalSnapshot, restoreJournal } from '../dist/features/history.js';

const leda=characters.find(character=>character.en==='Leda');
const civilian=classes.find(job=>job.en==='Civilian').id, hunter=classes.find(job=>job.en==='Hunter').id, brigand=classes.find(job=>job.en==='Brigand').id;
const make=()=>createPlan({characterId:leda.id,classId:civilian,level:1,phase:0,minimum:leda.minimum[0],stats:leda.base.slice()}, {seed:'0x2e4de38a',targetLevel:8});
const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>new Response(await fs.readFile(url));
try {
  const plan=make(),before=await simulatePlan(plan);
  plan.steps[4].kind='exam';
  const manual=await simulatePlan(plan);
  applyPlanClass(plan,hunter,[2]);
  const after=await simulatePlan(plan);
  assert.equal(plan.steps[2].kind,'exam');
  assert.equal(plan.steps[2].classSkip,true);
  assert.equal(plan.steps[2].classSkipAuto,true);
  assert.equal(after.rows[2].beforeLevel,after.rows[2].level,'The class change itself never grants a level');
  assert.deepEqual(after.rows[2].stats,after.rows[2].beforeStats);
  assert.deepEqual(after.rows.slice(0,2),manual.rows.slice(0,2),'Earlier RNG steps remain unchanged');
  assert.equal(after.rows.length,manual.rows.length+1,'Append a normal level-up to still reach the target');
  assert.equal(after.rows.at(-1).level,8);
  assert.equal(plan.steps[3].kind,'level','Inherited class rows do not all become skips');
  assert.equal(plan.steps[4].kind,'exam','Existing explicit skip remains');
  const saved=JSON.parse(JSON.stringify(plan));
  assert.deepEqual(await simulatePlan(saved),after,'Class binding survives save/reload');
  setPlanStepKind(plan,[2,4],'level');
  await simulatePlan(plan);
  assert.equal(plan.steps[2].kind,'exam','Restore cannot unbind a class change');
  assert.equal(plan.steps[4].kind,'level','Regular skips can still be restored');
  setPlanStepKind(plan,[4],'exam');
  applyPlanClass(plan,civilian,[2]);
  assert.deepEqual(await simulatePlan(plan),manual,'Removing the boundary removes only its automatic skip');
  assert.equal(plan.steps[2].classSkip,undefined);
  assert.equal(plan.steps[4].kind,'exam');
  applyPlanClass(plan,hunter,[4]);await simulatePlan(plan);
  assert.equal(plan.steps[4].classSkip,true);
  assert.equal(plan.steps[4].classSkipAuto,undefined,'Binding an existing manual skip never adds another skip');
  applyPlanClass(plan,civilian,[4]);
  assert.deepEqual(await simulatePlan(plan),manual,'Removing a manual skip binding preserves the exam');

  const batch=make();prepareSteps(batch);
  applyPlanClass(batch,hunter,[4,1]);prepareSteps(batch);
  assert.deepEqual(batch.steps.flatMap((step,index)=>step.classSkip?[index]:[]),[1],'Only actual transitions in a multi-row selection bind a skip');
  applyPlanClass(batch,brigand,[5]);prepareSteps(batch);
  assert.deepEqual(batch.steps.flatMap((step,index)=>step.classSkip?[index]:[]),[1,5]);
  const preview=await previewPlanClass(batch,civilian,[0]),applied=structuredClone(batch);
  applyPlanClass(applied,civilian,[0]);
  assert.deepEqual(await simulatePlan(applied),preview.result,'Earlier overwrite has matching preview and committed RNG');
  assert.ok(applied.steps.every(step=>!step.classSkip));
  assert.deepEqual(preview.result,before,'Cleared auto boundaries do not leave stray skips');
  const starting=structuredClone(batch);applyPlanClass(starting,brigand);prepareSteps(starting);
  assert.ok(starting.steps.every(step=>step.kind==='level'),'Changing the initial class is not a timeline reclass');
  markPlanSteps(batch,[1],true,100);prepareSteps(batch);
  assert.equal(batch.steps[1].completedAt,100,'Preparing a bound skip is idempotent for completion');
  applyPlanClass(batch,brigand,[1]);prepareSteps(batch);
  assert.equal(batch.steps[1].completed,undefined,'A newly selected class is a new action to perform');

  const state={plans:[batch],lists:[{id:'party',planIds:[batch.id]}],people:[]};
  const history=createHistory();history.register('journal',journalSnapshot(state),snapshot=>restoreJournal(state,snapshot));
  const preEdit=structuredClone(batch);
  applyPlanClass(batch,civilian,[1]);prepareSteps(batch);history.record('journal',journalSnapshot(state));
  history.undo();assert.deepEqual(journalSnapshot(state).plans[0],journalSnapshot({plans:[preEdit]}).plans[0]);
  history.redo();assert.equal(state.plans[0].steps[1].classSkip,undefined);
} finally {globalThis.fetch=originalFetch;}

const windowPlan=make();
windowPlan.steps=[{kind:'exam'},{kind:'exam'},{kind:'level'},{kind:'exam'},{kind:'level'},{kind:'exam'},{kind:'level'},{kind:'exam'}];
prepareSteps(windowPlan);
const window=()=>planActionWindow(planActionGroups(windowPlan));
assert.equal(window().previous,null);
assert.deepEqual(window().current.steps.map(step=>step.index),[0,1]);
assert.equal(window().next.steps[0].index,3);
markPlanSteps(windowPlan,[0],true);
assert.equal(window().current.steps[0].index,0,'Partial progress stays in the current group');
markPlanSteps(windowPlan,[1],true);
assert.equal(window().previous.steps[0].index,0);
assert.equal(window().current.steps[0].index,3);
assert.equal(window().next.steps[0].index,5);
markPlanSteps(windowPlan,[5],true);
assert.equal(window().next.steps[0].index,7,'Already completed later groups are not presented as the next pending action');
markPlanSteps(windowPlan,[3,7],true);
assert.equal(window().finished,true);assert.equal(window().current,null);assert.equal(window().next,null);
markPlanSteps(windowPlan,[7],false);
assert.equal(window().current.steps[0].index,7,'Undo reopens the corresponding action');
assert.deepEqual(planActionWindow([]),{previous:null,current:null,next:null,finished:false});

// A DOM-free controller check: completing one plan must only focus/scroll that
// plan, honor reduced motion and focus its all-done message at the end.
const calls=[];
const control={focus:options=>calls.push(['focus',options])};
const target={querySelector:()=>control,scrollIntoView:options=>calls.push(['scroll',options])};
const finished={querySelector:()=>null,focus:options=>calls.push(['finished',options]),scrollIntoView:options=>calls.push(['scroll',options])};
const first={dataset:{linkedPlan:'one'},querySelector:()=>{throw Error('Wrong plan selected');}};
const second={dataset:{linkedPlan:'two'},querySelector:selector=>selector.includes('current')?target:null};
const root={querySelectorAll:()=>[first,second]};
assert.equal(advancePlanFocus(root,'missing'),false);
advancePlanFocus(root,'two');
assert.deepEqual(calls,[['focus',{preventScroll:true}],['scroll',{block:'nearest',behavior:'smooth'}]]);
calls.length=0;second.querySelector=selector=>selector.includes('current')?null:finished;
advancePlanFocus(root,'two',true);
assert.deepEqual(calls,[['finished',{preventScroll:true}],['scroll',{block:'nearest',behavior:'instant'}]]);

const luminance=hex=>{const rgb=hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};
for(const id of Object.keys(portraits)){
  assert.match(characterColors[id],/^#[0-9a-f]{6}$/);
  assert.ok(1.05/(luminance(characterColors[id])+.05)>=4.5,`${id}: white button labels need sufficient contrast`);
}
assert.equal(new Set(['PID_レダ','PID_カイ','PID_シロッコ'].map(characterAccent)).size,3);
assert.match(characterAccent('missing'),/^#[0-9a-f]{6}$/);
console.log('Plan workflow: automatic class skips, protected restore, inherited rows, overwrite/preview, persistence/history, previous/current/next, scoped scrolling and portrait-color contrast passed.');
