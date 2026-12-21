// Only the result cells can shortcut Skip. Restoring an exam requires its
// explicit button, so reading or selecting the left-side fields is harmless.
export function planSkipClickIndex(event) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null;
  const target = event.target, row = target.closest('[data-plan-row]');
  if (!row) return null;
  const button = target.closest('button[data-plan-skip]');
  if (button) {
    const index = Number(button.dataset.planSkip);
    return !button.disabled && Number.isInteger(index) && index >= 0 ? index : null;
  }
  if (row.classList.contains('exam-step') || target.closest('button,input,select,textarea,a,label,[contenteditable]')) return null;
  const cell = target.closest('td.gain-cell,td.plan-step-action');
  const index = Number(row.dataset.planRow);
  return cell?.closest('[data-plan-row]') === row && Number.isInteger(index) && index >= 0 ? index : null;
}
