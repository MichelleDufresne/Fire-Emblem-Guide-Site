export function planProgress(plan) {
  const steps = plan.steps || [];
  const completed = steps.filter(step => step.completed === true).length;
  return { completed, total: steps.length, next: steps.findIndex(step => step.completed !== true) };
}

export function markPlanSteps(plan, indexes, completed, now = Date.now()) {
  for (const index of new Set(indexes)) {
    const step = plan.steps?.[index];
    if (!step || step.completed === completed) continue;
    if (completed) { step.completed = true; step.completedAt = now; }
    else { delete step.completed; delete step.completedAt; }
  }
}

export function completionButton(step, index) {
  const done = step.completed === true;
  return `<button class="plan-complete ${done ? 'is-done' : ''}" data-plan-complete="${index}" aria-pressed="${done}" aria-label="${done ? 'Mark active' : 'Mark completed'}: step ${index + 1}" title="${done ? 'Mark this operation as active' : 'Record this operation as completed'}"><span>${done ? 'Done' : 'Complete'}</span></button>`;
}

export function progressHTML(plan) {
  const { completed, total, next } = planProgress(plan);
  const edited = completed || plan.steps?.some(s => s.kind === 'exam' || s.classEdited || s.mountEdited || s.exams);
  return `<div class="plan-progress-count" role="status"><strong>${completed} / ${total}</strong><span>completed</span>${total && completed === total ? '<b>All done</b>' : next >= 0 ? `<small>Next: step ${next + 1}</small>` : ''}</div><progress value="${completed}" max="${total || 1}" aria-label="Completed operations"></progress>
    <div class="plan-progress-actions">
      <button type="button" class="btn small danger" data-reset-plan aria-haspopup="dialog" ${edited ? '' : 'disabled'}>Reset plan</button>
      <button type="button" class="btn small" data-plan-complete-next ${next < 0 ? 'disabled' : ''}>Complete next${next >= 0 ? ` · ${next + 1}` : ''}</button>
    </div>`;
}
