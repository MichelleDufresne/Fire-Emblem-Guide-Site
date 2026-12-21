import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { characters, classes, mounts } from '../dist/data.js';
import { createPlan, prepareSteps, simulatePlan } from '../dist/plan-model.js';
import { linkedPlans, setPartyPlanLinks, linkPlanToParty, planSkipGroups, planActionGroups, partyPlanGroups } from '../dist/features/party/plans.js';
import { linkedPlansHTML, planLinkChoicesHTML } from '../dist/features/party/plan-view.js';
import { markPlanSteps } from '../dist/features/growth/progress.js';
import { createHistory, journalSnapshot, restoreJournal } from '../dist/features/history.js';

const character = characters.find(character => character.id === 'PID_レダ');
const plan = createPlan({ characterId: character.id, classId: character.classId, level: 5, phase: 0, minimum: character.minimum[0], stats: character.base.slice() }, {
  id: 'plan-a', name: 'Leda <first>', personId: 'member-a', seed: '0x2e4de38a', targetLevel: 8,
  steps: [{kind:'exam'}, {kind:'exam'}, {kind:'level'}, {kind:'exam'}, {kind:'level'}, {kind:'level'}]
});
prepareSteps(plan);
const alternative = {...structuredClone(plan), id:'plan-b', name:'Leda second', personId:undefined};
const unrelated = {...structuredClone(plan), id:'plan-c', characterId:characters[0].id, personId:'member-b'};
const state = {
  lists:[{id:'party-a',name:'Party A'}, {id:'party-b',name:'Party B'}],
  people:[{id:'member-a',list:'party-a'}, {id:'member-b',list:'party-b'}],
  plans:[plan,alternative,unrelated], groups:[{id:'manual',list:'party-a',title:'My group'}], entries:[{id:'note',list:'party-a',text:'Manual note'}],
  activeList:'party-a',activePlan:plan.id,page:'party'
};
const manual = structuredClone([state.people,state.groups,state.entries]);
assert.deepEqual(linkedPlans(state,'party-a').map(plan=>plan.id),['plan-a'], 'Existing character links appear without a migration');
assert.deepEqual(linkedPlans(state,'missing'),[]);
setPartyPlanLinks(state,'party-a',['plan-a','plan-b','plan-a','missing']);
assert.deepEqual(state.lists[0].planIds,['plan-a','plan-b']);
assert.deepEqual(linkedPlans(state,'party-b').map(plan=>plan.id),['plan-c'], 'Parties keep independent selections');
assert.equal(partyPlanGroups(state,'party-a').length,1, 'Two plans for the same character share a character group');
assert.equal(partyPlanGroups(state,'party-a')[0].plans.length,2, 'Alternative plans are never merged into one schedule');
assert.deepEqual(planSkipGroups(plan).map(group=>[group.level,group.steps.map(step=>step.index)]),[[5,[0,1]],[6,[3]]]);
const snapshot = JSON.stringify(plan);
planSkipGroups(plan);
assert.equal(JSON.stringify(plan),snapshot,'Rendering does not prepare or mutate a plan');
markPlanSteps(plan,[1],true,123);
assert.deepEqual(planSkipGroups(plan)[0].steps.map(step=>step.completed),[false,true], 'Repeated skips at the same level retain distinct completion status');
assert.equal(partyPlanGroups(state,'party-a')[0].plans[0].completed,1);

// Restoring one skipped roll removes it immediately and re-groups later levels.
plan.steps[0].kind='level';prepareSteps(plan);
assert.deepEqual(planSkipGroups(plan).map(group=>[group.level,group.steps.map(step=>step.index)]),[[6,[1]],[7,[3]]]);
assert.equal(planSkipGroups(plan)[0].steps[0].completed,true);
setPartyPlanLinks(state,'party-a',[]);
assert.deepEqual(linkedPlans(state,'party-a'),[], 'Explicit unlink does not revive old personId links');
linkPlanToParty(state,'party-a','plan-b');linkPlanToParty(state,'party-a','plan-a');linkPlanToParty(state,'party-a','plan-a');
assert.deepEqual(linkedPlans(state,'party-a').map(plan=>plan.id),['plan-a','plan-b'], 'Plan-side links use the same selection without duplicates');
assert.deepEqual([state.people,state.groups,state.entries],manual, 'Linking must not overwrite manual party groups, members or notes');

const history=createHistory();
history.register('journal',journalSnapshot(state),snapshot=>restoreJournal(state,snapshot));
setPartyPlanLinks(state,'party-a',['plan-b']);
markPlanSteps(alternative,[0],true,456);
history.record('journal',journalSnapshot(state));
history.undo();
assert.equal(linkedPlans(state,'party-a').length,2);
assert.equal(state.plans[1].steps[0].completed,undefined);
history.redo();
assert.deepEqual(linkedPlans(state,'party-a').map(plan=>plan.id),['plan-b']);
assert.equal(state.plans[1].steps[0].completedAt,456);
const loaded=JSON.parse(JSON.stringify(state));
assert.equal(JSON.stringify(partyPlanGroups(loaded,'party-a')),JSON.stringify(partyPlanGroups(state,'party-a')),'Links and completion survive export/import or reload');
const copy={...loaded.lists[0],id:'copy',planIds:linkedPlans(loaded,'party-a').map(plan=>plan.id)};
loaded.lists.push(copy);setPartyPlanLinks(loaded,'copy',[]);
assert.equal(linkedPlans(loaded,'party-a').length,1,'Changing copied party links leaves original links intact');
loaded.plans=[];
assert.deepEqual(linkedPlans(loaded,'party-a'),[],'Deleted plans never render dangling links');

// Class and mount changes on consecutive exam steps remain visible individually.
const mountedClass=classes.find(job=>job.mountType==='马');
const mount=mounts.find(mount=>mount.type==='马');
const mounted={...structuredClone(alternative),steps:[{kind:'exam',classEdited:true,classId:mountedClass.id,mountEdited:true,mountId:mount.id},{kind:'exam',classEdited:true,classId:character.classId}]};
const mountedGroup=planSkipGroups(mounted)[0];
assert.equal(mountedGroup.steps[0].mountId,mount.id);
assert.equal(mountedGroup.steps[1].mountId,'');
assert.notEqual(mountedGroup.steps[0].classId,mountedGroup.steps[1].classId);

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const ui={esc,icon:()=>'<svg></svg>',portrait:()=>'<span class="avatar"></span>',characterName:id=>characters.find(character=>character.id===id)?.en||id,jobName:id=>classes.find(job=>job.id===id)?.en||id,mountName:id=>mounts.find(mount=>mount.id===id)?.en||id,routeLabel:route=>route};
setPartyPlanLinks(state,'party-a',['plan-a','plan-b']);
const html=linkedPlansHTML(state,'party-a',ui);
assert.match(html,/Leda &lt;first&gt;/);
assert.doesNotMatch(html,/<first>|undefined|NaN/);
assert.match(html,/data-open-plan="plan-a" data-plan-step="1"/,'Jump links address the actual step index, not level');
assert.match(html,/data-party-plan="plan-a" data-party-action="1" data-party-step-complete="1" data-party-control="complete" aria-pressed="true"/);
assert.match(html,/Skip × 2/,'Consecutive skips become a counted action instead of repeated cards');
assert.doesNotMatch(html,/linked-step-number|Open step \d+|step \d+/,'Internal step numbers are never presented as content or tooltips');
const choices=planLinkChoicesHTML(state,'party-a',ui);
assert.equal((choices.match(/ checked/g)||[]).length,2);
assert.match(choices,/name="planId" value="plan-b"/);
setPartyPlanLinks(state,'party-a',[]);
assert.match(linkedPlansHTML(state,'party-a',ui),/Choose growth plans/);
setPartyPlanLinks(state,'party-a',['plan-b']);state.plans[1].steps=[];
assert.match(linkedPlansHTML(state,'party-a',ui),/No class changes or skipped level-ups/);

// Class edits are always skips, including old saved edits on normal level-ups.
const hunter=classes.find(job=>job.en==='Hunter'),brigand=classes.find(job=>job.en==='Brigand'),warrior=classes.find(job=>job.en==='Warrior');
const transitions={...structuredClone(plan),id:'transitions',level:1,targetLevel:4,steps:[
  {kind:'level',classEdited:true,classId:hunter.id},
  {kind:'exam',classEdited:true,classId:hunter.id},
  {kind:'exam'},
  {kind:'exam',classEdited:true,classId:brigand.id},
  {kind:'level'},
  {kind:'level',classEdited:true,classId:warrior.id}
]};
prepareSteps(transitions);
const transitionGroups=planActionGroups(transitions);
assert.deepEqual(transitionGroups.map(group=>[group.level,group.actions.map(action=>[action.kind,action.classId,action.steps.map(step=>step.index)])]),[
  [1,[['skip',hunter.id,[0,1,2]],['skip',brigand.id,[3]]]],
  [2,[['skip',warrior.id,[5]]]]
]);
assert.equal(transitionGroups[0].actions[1].fromClassId,hunter.id);
assert.equal(transitionGroups[1].actions[0].fromClassId,brigand.id);
assert.equal(transitionGroups.reduce((sum,group)=>sum+group.classChanges,0),3);
assert.equal(transitionGroups.reduce((sum,group)=>sum+group.skips,0),5);
const transitionState={...state,plans:[transitions],lists:[{id:'party-a',planIds:[transitions.id]}]};
const transitionsHTML=()=>linkedPlansHTML(transitionState,'party-a',ui);
const remainingLicenses=()=>transitionsHTML().match(/aria-label="Remaining license demand">([\s\S]*?)<\/div>/)[1];
assert.match(remainingLicenses(),/<small>Remaining<\/small>/);
assert.match(remainingLicenses(),/<strong>3<\/strong> Beginner License/);
assert.match(remainingLicenses(),/<strong>1<\/strong> Specialty License/);
assert.match(remainingLicenses(),/<strong>1<\/strong> Advanced License/);
assert.doesNotMatch(transitionsHTML(),/Change class, then level up/);
assert.match(transitionsHTML(),/Change class: Hunter → Brigand/);
assert.match(transitionsHTML(),/3 class changes · 5 skips/);
assert.match(transitionsHTML(),/data-plan-step="0"/,'Bound class changes link back to their skip row');
assert.doesNotMatch(transitionsHTML(),/data-plan-step="5"/,'Only current and next actions display initially');
assert.doesNotMatch(transitionsHTML(),/Stay at Lv\.|Starting class:|Use \d+ exams/,'Repeated level, class and exam explanations stay out of compact cards');
assert.match(transitionsHTML(),/data-party-action="0" data-party-step-complete="0" data-party-control="complete"/);
markPlanSteps(transitions,[0],true,500);
assert.match(remainingLicenses(),/<strong>2<\/strong> Beginner License/,'Completing a bound class skip consumes exactly one license');
assert.match(transitionsHTML(),/data-party-action="0" data-party-step-complete="1" data-party-control="complete"/,'Complete next advances inside the group without exposing the index');
assert.match(transitionsHTML(),/data-party-action="0" data-party-step-complete="0" data-party-control="undo"/);
markPlanSteps(transitions,[1,2],true,501);
assert.doesNotMatch(remainingLicenses(),/Beginner License/,'Grades with no remaining demand are hidden');
assert.match(remainingLicenses(),/<strong>1<\/strong> Specialty License/,'Pending class-change licenses remain visible');
assert.match(transitionsHTML(),/data-party-action="0" data-party-step-complete="2" data-party-control="complete" aria-pressed="true"/);
assert.match(transitionsHTML(),/data-plan-step="5"/,'The next preview advances when the current group is complete');
assert.equal((transitionsHTML().match(/data-action-state=/g)||[]).length,3);
markPlanSteps(transitions,[2],false);
assert.match(remainingLicenses(),/<strong>1<\/strong> Beginner License/,'Undo restores the remaining license demand');
assert.equal(planActionGroups(transitions)[0].completed,2,'Undo preserves the other completed skips');
markPlanSteps(transitions,[2,3,5],true,502);
assert.match(remainingLicenses(),/No licenses remaining/);
assert.doesNotMatch(remainingLicenses(),/license-need|Total/);
assert.equal(planActionGroups(transitions)[1].completed,1,'Class skips use the same completion as the growth plan');
assert.match(transitionsHTML(),/All planned actions completed/);
const transitionsSaved=JSON.parse(JSON.stringify(transitions));
assert.deepEqual(planActionGroups(transitionsSaved),planActionGroups(transitions));
const mountedActions=planActionGroups(mounted)[0].actions;
assert.equal(mountedActions.length,2,'A mount or class change prevents skips from being condensed across it');
const mountedBond={...mounted,steps:[{kind:'exam',classEdited:true,classId:mountedClass.id,mountEdited:true,mountId:mount.id},{kind:'exam',mountEdited:true,mountId:''}]};
assert.equal(planActionGroups(mountedBond)[0].actions.length,2,'No mount is also a meaningful grouping boundary');

const originalFetch=globalThis.fetch;
globalThis.fetch=async url=>new Response(await fs.readFile(url));
try {
  const simulated=structuredClone(plan),before=await simulatePlan(simulated);
  const fixture={...state,plans:[simulated]};
  setPartyPlanLinks(fixture,'party-a',[simulated.id]);
  linkedPlansHTML(fixture,'party-a',ui);
  markPlanSteps(simulated,[1,3],true);
  assert.deepEqual(await simulatePlan(simulated),before,'Party linking and completion leave RNG and growth output unchanged');
  const baseline=await simulatePlan(structuredClone(transitionsSaved));
  planActionGroups(transitionsSaved);markPlanSteps(transitionsSaved,[0,1,2,3,5],true);
  assert.deepEqual(await simulatePlan(transitionsSaved),baseline,'Grouping and completing class transitions must preserve class inheritance, RNG and level-up output');
} finally {globalThis.fetch=originalFetch;}
console.log('Party plan links: legacy links, multi-select, class transitions, condensed class-bound skips, independent completion, save/reload, undo/redo, deletion and simulation parity passed.');
