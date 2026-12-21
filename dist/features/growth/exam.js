export function minimumExamPassRate(roll) {
  return Number.isFinite(roll) && roll >= 0 && roll < 100 ? Math.floor(roll) + 1 : null;
}

const formatRoll = roll => Number.isFinite(roll) ? roll.toFixed(4).replace(/(\.\d{2})0+$/, '$1') : '—';

export function examCellHTML(row, { showRng = false, expanded = false, previous } = {}) {
  const minimum = minimumExamPassRate(row.examRoll);
  const priorMinimum = previous ? minimumExamPassRate(previous.examRoll) : null;
  const changed = priorMinimum !== null && priorMinimum !== minimum;
  const rollChanged = previous && previous.examRoll !== row.examRoll;
  const title = minimum === null ? 'Exam prediction unavailable.' :
    `Minimum whole-number pass rate needed at this step: ${minimum}%. Exam roll: ${formatRoll(row.examRoll)}. The in-game pass rate must be higher than the roll.${changed ? ` Previous minimum: ${priorMinimum}%.` : ''}`;
  const prior = row.skipped?.length || 0;
  return `<span class="exam-minimum ${changed ? 'rng-changed' : ''}" title="${title}" aria-label="Minimum exam pass rate: ${minimum === null ? 'unavailable' : minimum + ' percent'}">${minimum === null ? '—' : `<small>≥</small>${minimum}%`}</span>` +
    ((showRng || expanded) ? `<span class="cell-rng ${rollChanged ? 'rng-changed' : ''}" title="Exam roll: ${rollChanged ? formatRoll(previous.examRoll) + ' → ' : ''}${formatRoll(row.examRoll)}">${formatRoll(row.examRoll)}</span>` : '') +
    (prior ? `<small class="exam-prior" title="${prior} earlier exam${prior === 1 ? '' : 's'} from the saved plan are included before this step.">${prior} prior exam${prior === 1 ? '' : 's'}</small>` : '');
}
