import { linkedPlans, partyPlanGroups, planActionGroups, planActionWindow } from './plans.js';
import { characterAccent } from './character-colors.js';
import { planLicenseBudget, licenseNeedHTML } from '../growth/license-budget.js';
import { classIcons } from '../../class-icons.js';

function actionHTML(plan, group, action, ui, state, budget) {
  const { esc, jobName, mountName } = ui;
  const completed = action.steps.filter(step => step.completed), pending = action.steps.find(step => !step.completed);
  const done = !pending, first = action.steps[0].index, lastDone = completed.at(-1)?.index;
  const target = pending?.index ?? lastDone, multi = action.steps.length > 1;
  const title = action.kind === 'skip' ? `Skip${multi ? ' × ' + action.steps.length : ''}` : 'Change class';
  const change = action.fromClassId !== null ? `${jobName(action.fromClassId)} → ${jobName(action.classId)}` : '';
  const heading = change && !action.steps[0].completed ? `Change class: ${change}` : `${jobName(action.classId)} · ${title}`;
  const current = state === 'current';
  const sprite = id => classIcons[id] ? `<img src="${classIcons[id]}" alt="" title="${esc(jobName(id))}" width="24" height="28" loading="lazy" decoding="async" draggable="false">` : '';
  const classArt = `${change && !action.steps[0].completed ? `${sprite(action.fromClassId)}<span>→</span>` : ''}${sprite(action.classId)}`;
  const aria = `${plan.name}, Lv. ${group.level}, ${title}, ${jobName(action.classId)}`;
  const examRate = `<span class="linked-exam-rate" data-party-exam="${esc(plan.id)}" data-exam-step="${target}" aria-label="Calculating minimum class exam pass rate" aria-busy="true"><small>Pass</small><b>…</b></span>`;
  const attributes = index => `data-party-plan="${esc(plan.id)}" data-party-action="${first}" data-party-step-complete="${index}"`;
  return `<li class="linked-action ${done ? 'is-done' : ''}" data-action-state="${state}" ${state === 'current' ? 'aria-current="step"' : ''}>
    <div class="linked-action-position"><span class="linked-action-phase">${{ previous: 'Previous', current: 'Current', next: 'Next' }[state]}</span><strong>Lv. ${group.level}</strong></div>
    <button class="linked-action-link" data-open-plan="${esc(plan.id)}" data-plan-step="${target}" title="${esc(heading)} · ${esc(title)} · Open plan">
      <span class="linked-action-art" aria-hidden="true">${classArt}</span><span class="linked-action-copy"><strong>${esc(heading)}</strong>${current ? `<span class="linked-action-meta">${examRate}${change && !action.steps[0].completed ? `<small>${esc(title)}</small>` : ''}${action.mountId ? `<small>${esc(mountName(action.mountId))}</small>` : ''}<span class="license-action-cost" aria-label="Licenses still needed for this action">${licenseNeedHTML(budget, action.steps.filter(step => !step.completed).map(step => step.index))}</span></span>` : ''}</span>
    </button>
    <div class="linked-action-status">${current ? '' : examRate}${current && multi ? `<span class="linked-action-progress" aria-live="polite">${completed.length}/${action.steps.length}</span>` : ''}
      ${state === 'next' ? '' : `
      ${multi && completed.length && !done ? `<button class="icon-button linked-action-undo" ${attributes(lastDone)} data-party-control="undo" title="Undo the last completed skip" aria-label="Undo last completed skip: ${esc(aria)}">Undo</button>` : ''}
      <button class="btn small linked-complete ${done ? 'is-done' : ''}" ${attributes(target)} data-party-control="complete" aria-pressed="${done}" aria-label="${done ? 'Undo last completion' : multi ? 'Complete next skip' : 'Complete'}: ${esc(aria)}" title="${done ? 'Undo the last completion' : multi ? 'Record one more skipped level-up' : 'Record this action as completed'}">${done ? 'Undo' : 'Complete'}</button>`}
    </div>
  </li>`;
}

const actionCounts = (classChanges, skips) => [classChanges ? `${classChanges} class ${classChanges === 1 ? 'change' : 'changes'}` : '', skips ? `${skips} ${skips === 1 ? 'skip' : 'skips'}` : ''].filter(Boolean).join(' · ') || 'No actions';

function actionWindowHTML(plan, groups, ui) {
  const window = planActionWindow(groups);
  const budget = planLicenseBudget(plan);
  const remaining = budget.costs.filter(cost => !cost.completed).map(cost => cost.index);
  return `<div class="linked-plan-tools">${budget.costs.length ? `<div class="license-plan-total" aria-label="Remaining license demand">${remaining.length ? `<small>Remaining</small>${licenseNeedHTML(budget, remaining)}` : '<small>No licenses remaining</small>'}</div>` : '<small>No class changes or skipped level-ups yet.</small>'}<button class="linked-open-plan" data-open-plan="${ui.esc(plan.id)}" title="Open full growth plan">Open plan</button></div><ol class="linked-action-window">${['previous','current','next'].filter(state => window[state]).map(state => actionHTML(plan, window[state], window[state], ui, state, budget)).join('')}</ol>${window.finished ? `<div class="linked-plan-finished" tabindex="-1" role="status">All planned actions completed</div>` : ''}`;
}

export function linkedPlansHTML(state, partyId, ui) {
  const { esc, icon, portrait, characterName, routeLabel } = ui;
  const characters = partyPlanGroups(state, partyId), count = characters.reduce((sum, character) => sum + character.plans.length, 0);
  return `<div class="section-heading"><h2>Linked plans <span class="linked-count">${count}</span></h2><button class="btn small" data-link-party-plans>${count ? 'Manage links' : 'Link plans'}</button></div>
    ${!count ? '<div class="linked-empty">Choose growth plans to see their class changes and skipped level-ups here.</div>' : `<div class="linked-characters">${characters.map(character => `<section class="linked-character" aria-label="${esc(characterName(character.characterId))}" style="--character-color:${characterAccent(character.characterId)}"><div class="linked-plan-list">${character.plans.map(({ plan, groups, total, completed, skips, classChanges }) => `<details class="linked-plan" data-linked-plan="${esc(plan.id)}" open>
      <summary>${portrait(character.characterId)}<span class="linked-plan-title" title="${esc(characterName(character.characterId))} · Lv. ${plan.level} → ${plan.targetLevel}${plan.route ? ' · ' + esc(routeLabel(plan.route)) : ''}"><strong>${esc(plan.name)}</strong></span><span class="linked-skip-count" title="${esc(actionCounts(classChanges, skips))}">${completed}/${total} done</span>${icon('chevron')}</summary>
      <div class="linked-plan-body">
      ${actionWindowHTML(plan, groups, ui)}
      </div></details>`).join('')}</div></section>`).join('')}</div>`}`;
}

export function planLinkChoicesHTML(state, partyId, ui) {
  const selected = new Set(linkedPlans(state, partyId).map(plan => plan.id));
  return planChoicesHTML(state, selected, ui);
}

export function planChoicesHTML(state, selected, ui, showGroup = false) {
  const { esc, portrait, characterName, routeLabel } = ui;
  const names = new Map(state.planGroups?.map(group => [group.id, group.name]));
  return state.plans.map(plan => {
    const name = characterName(plan.characterId), route = plan.route ? routeLabel(plan.route) : '';
    const groupName = names.get(plan.planGroupId) || 'Ungrouped';
    let detail = esc(groupName);
    if (!showGroup) {
      const groups = planActionGroups(plan), skips = groups.reduce((sum, group) => sum + group.skips, 0), changes = groups.reduce((sum, group) => sum + group.classChanges, 0);
      detail = actionCounts(changes, skips);
    }
    return `<label class="plan-link-option" data-plan-link-option data-search="${esc(`${plan.name} ${name} ${route} ${groupName}`.toLocaleLowerCase())}"><input type="checkbox" name="planId" value="${esc(plan.id)}" ${selected.has(plan.id) ? 'checked' : ''}>${portrait(plan.characterId)}<span><strong>${esc(plan.name)}</strong><small>${esc(name)} · Lv. ${plan.level} → ${plan.targetLevel}${route ? ' · ' + esc(route) : ''}</small></span><span class="plan-link-skip-count">${detail}</span></label>`;
  }).join('');
}
