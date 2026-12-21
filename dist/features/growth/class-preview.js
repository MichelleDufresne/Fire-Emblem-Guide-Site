import { applyPlanClass, applyPlanMount, simulatePlan } from '../../plan-model.js';

export async function previewPlanClass(plan, classId, indexes = null) {
  const candidate = structuredClone(plan);
  applyPlanClass(candidate, classId, indexes);
  // Use the applied-route simulation, including minimum-gain rolls and stat caps.
  return { plan: candidate, result: await simulatePlan(candidate) };
}

export function createClassPreview(plan, indexes, onResult, onError) {
  return createPreview(plan, indexes, previewPlanClass, onResult, onError);
}

export async function previewPlanMount(plan, mountId, indexes = null) {
  const candidate = structuredClone(plan);
  applyPlanMount(candidate, mountId, indexes);
  return { plan: candidate, result: await simulatePlan(candidate) };
}

export function createMountPreview(plan, indexes, onResult, onError) {
  return createPreview(plan, indexes, previewPlanMount, onResult, onError);
}

function createPreview(plan, indexes, build, onResult, onError) {
  const original = structuredClone(plan), cache = new Map();
  let frame = 0, revision = 0;
  return {
    show(classId) {
      const request = ++revision;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(async () => {
        frame = 0;
        try {
          if (!cache.has(classId)) cache.set(classId, build(original, classId, indexes));
          const preview = await cache.get(classId);
          if (request === revision) onResult(preview, classId);
        } catch (error) {
          if (request === revision) onError(error);
        }
      });
    },
    cancel() { revision++; cancelAnimationFrame(frame); frame = 0; }
  };
}

export function compareGrowthRows(current, next) {
  const before = current.preview || current, after = next.preview || next;
  const delta = after.gains.map((gain, index) => gain - before.gains[index]);
  return { before, after, delta, changed: delta.some(value => value !== 0),
    totalBefore: before.gains.reduce((sum, gain) => sum + gain, 0),
    totalAfter: after.gains.reduce((sum, gain) => sum + gain, 0) };
}

export function gainComparisonHTML(before, after) {
  return `<span class="gain gain-comparison ${after > before ? 'gain-increase' : 'gain-decrease'}" title="Level-up gain: +${before} → +${after}"><small>${before}</small><span>→</span><strong>${after}</strong></span>`;
}
