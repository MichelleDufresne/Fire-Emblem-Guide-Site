export function advancePlanFocus(root, planId, reducedMotion = false) {
  const plan = [...root.querySelectorAll('[data-linked-plan]')].find(node => node.dataset.linkedPlan === planId);
  if (!plan) return false;
  const target = plan.querySelector('[data-action-state="current"]') || plan.querySelector('.linked-plan-finished');
  if (!target) return false;
  const control = target.querySelector('[data-party-control="complete"]') || target;
  control.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth' });
  return true;
}
