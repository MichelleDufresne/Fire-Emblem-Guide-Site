import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { characters, classes, mounts } from '../dist/data.js';
import { simulate, ratesFor } from '../dist/engine.js';
import { createPlan, applyPlanClass, applyPlanMount, compareClassStats, displayPlanStats, seedPlanSettings, simulatePlan } from '../dist/plan-model.js';
import { previewPlanClass, previewPlanMount, compareGrowthRows } from '../dist/features/growth/class-preview.js';
import { mountChoices, mountFamilies, mountBonuses, compatibleMount, mountTypeInfo } from '../dist/features/growth/mounts.js';

const originalFetch = globalThis.fetch;
globalThis.fetch = async url => new Response(await fs.readFile(url));
const leda = characters.find(character => character.id === 'PID_レダ');
const snapshot = row => ({ level: row.level, before: row.before, after: row.after, gains: row.gains, stats: row.stats });

try {
  for (const level of [2, 30, 94]) {
    for (const knownStats of [true, false]) {
      const seed = level === 2 ? 0 : level === 30 ? 0x6338ccb8 : 0x7fffffff;
      const config = { characterId: leda.id, classId: leda.classId, mountId: '', level,
        minimum: leda.minimum[0], phase: 0, rates: null, stats: knownStats ? leda.base.slice() : Array(9).fill(null) };
      const recorded = await simulate({ ...config, seed,
        steps: Array.from({ length: 5 }, () => ({ classId: config.classId, exams: 0 })) });
      config.observations = recorded.rows.map(row => row.gains.slice());
      const source = structuredClone(config);
      const plan = createPlan(config, seedPlanSettings(config, seed));
      const full = await simulatePlan(plan);

      assert.equal(plan.level, level);
      assert.equal(Number(plan.seed), seed);
      assert.deepEqual(plan.stats, config.stats);
      assert.equal(full.rows[0].beforeLevel, level);
      assert.deepEqual(full.rows[0].beforeStats, config.stats);
      assert.deepEqual(full.rows[0].beforeCumulative, Array(9).fill(0));
      for (const [index, row] of full.rows.entries()) {
        if (index > 0) {
          assert.deepEqual(row.beforeStats, full.rows[index - 1].stats);
          assert.deepEqual(row.beforeCumulative, full.rows[index - 1].cumulative);
        }
      }
      assert.deepEqual(full.rows.slice(0, 5).map(row => row.gains), config.observations);
      assert.equal(full.rows.at(-1).level, plan.targetLevel);
      const currentLevel = level + 5;
      assert.equal(full.rows[plan.selectedStep].beforeLevel, Math.min(currentLevel, 98));

      if (currentLevel < 99) {
        assert.equal(full.rows[plan.selectedStep].before, recorded.seed);
        assert.deepEqual(full.rows[plan.selectedStep].beforeStats, recorded.stats);
        const future = await simulate({ ...config, level: currentLevel, seed: recorded.seed,
          stats: recorded.stats, steps: plan.steps.slice(5) });
        assert.deepEqual(full.rows.slice(5).map(snapshot), future.rows.map(snapshot));

        plan.targetLevel += 10;
        const extended = await simulatePlan(plan);
        assert.deepEqual(extended.rows.slice(0, full.rows.length).map(snapshot), full.rows.map(snapshot));

        plan.steps[5].kind = 'exam';
        const skipped = await simulatePlan(plan);
        assert.deepEqual(skipped.rows.slice(0, 5).map(snapshot), recorded.rows.map(snapshot));
        assert.equal(skipped.rows[5].level, currentLevel);
        assert.equal(skipped.rows[6].beforeLevel, currentLevel);
        assert.deepEqual(skipped.rows[5].beforeStats, recorded.stats);
        assert.deepEqual(skipped.rows[5].stats, recorded.stats);
        assert.deepEqual(skipped.rows[6].beforeStats, recorded.stats);
        assert.deepEqual(skipped.rows[6].beforeCumulative, skipped.rows[5].beforeCumulative);
        plan.steps[5].kind = 'level';
        const restored = await simulatePlan(plan);
        assert.deepEqual(restored.rows.map(snapshot), extended.rows.map(snapshot));
      }

      const saved = JSON.parse(JSON.stringify(plan));
      assert.equal(saved.selectedStep, plan.selectedStep);
      const reloaded = await simulatePlan(saved);
      assert.deepEqual(reloaded.rows.slice(0, 5).map(snapshot), recorded.rows.map(snapshot));
      assert.deepEqual(config, source);
    }
  }
  const baseStats = [44, 26, 20, 47, 33, 15, 20, 17, 42];
  const displayRow = { classId: 'JID_踊り子', beforeStats: baseStats,
    stats: baseStats.map(value => value + 1), beforeCumulative: Array(9).fill(2), cumulative: Array(9).fill(3) };
  const legacyPlan = { characterId: leda.id };
  const untouched = structuredClone(displayRow);
  assert.deepEqual(displayPlanStats(legacyPlan, displayRow, true).values, baseStats);
  legacyPlan.showClassBonuses = true;
  const withClass = displayPlanStats(legacyPlan, displayRow, true);
  assert.deepEqual(withClass.values, [48, 26, 20, 56, 38, 15, 20, 17, 47]);
  assert.equal(withClass.total, 287);
  assert.equal(withClass.label, 'With class');
  assert.deepEqual(displayPlanStats(legacyPlan, displayRow).values, withClass.values.map(value => value + 1));
  assert.deepEqual(displayPlanStats(legacyPlan, { ...displayRow, classId: 'JID_無職' }, true).values, baseStats);
  const negativeJob = classes.find(job => job.modifier.some(value => value < 0));
  assert.ok(displayPlanStats(legacyPlan, { ...displayRow, classId: negativeJob.id, stats: Array(9).fill(0) }).values.every(value => value >= 0));
  assert.deepEqual(displayPlanStats(legacyPlan, { ...displayRow, stats: Array(9).fill(120) }).values,
    classes.find(job => job.id === displayRow.classId).modifier.map(value => 99 + value));
  const unknown = displayPlanStats(legacyPlan, { ...displayRow, stats: Array(9).fill(null) });
  assert.equal(unknown.label, 'Growth gains');
  assert.deepEqual(unknown.values, displayRow.cumulative);
  assert.deepEqual(displayRow, untouched);
  assert.equal(JSON.parse(JSON.stringify(legacyPlan)).showClassBonuses, true);
  legacyPlan.modifierClassId = 'JID_無職';
  assert.deepEqual(displayPlanStats(legacyPlan, displayRow, true).values, baseStats);
  legacyPlan.modifierClassId = 'JID_踊り子';
  assert.deepEqual(displayPlanStats(legacyPlan, { ...displayRow, classId: 'JID_無職' }, true).values, withClass.values);
  assert.equal(JSON.parse(JSON.stringify(legacyPlan)).modifierClassId, 'JID_踊り子');
  legacyPlan.modifierClassId = '';
  assert.deepEqual(displayPlanStats(legacyPlan, displayRow, true).values, withClass.values);
  const comparison = compareClassStats(leda.id, baseStats, 'JID_無職', 'JID_踊り子');
  assert.deepEqual(comparison.current, baseStats);
  assert.deepEqual(comparison.next, withClass.values);
  assert.deepEqual(comparison.delta, [4, 0, 0, 9, 5, 0, 0, 0, 5]);
  assert.equal(comparison.total, 287);
  assert.equal(comparison.totalDelta, 23);
  const reversed = compareClassStats(leda.id, baseStats, 'JID_踊り子', 'JID_無職');
  assert.deepEqual(reversed.delta, comparison.delta.map(value => value === 0 ? 0 : -value));
  const unknownComparison = compareClassStats(leda.id, Array(9).fill(null), 'JID_無職', 'JID_踊り子');
  assert.equal(unknownComparison.known, false);
  assert.equal(unknownComparison.total, null);
  assert.deepEqual(unknownComparison.delta, comparison.delta);
  assert.deepEqual(displayRow, untouched);
  legacyPlan.showClassBonuses = false;
  assert.deepEqual(displayPlanStats(legacyPlan, displayRow, true).values, baseStats);

  const plan = createPlan({ characterId: leda.id, classId: displayRow.classId, level: 39,
    minimum: 2, phase: 0, stats: baseStats }, { seed: '0x26b12364', targetLevel: 45 });
  const withoutBonuses = await simulatePlan(plan);
  plan.showClassBonuses = true;
  plan.modifierClassId = 'JID_無職';
  const withBonuses = await simulatePlan(plan);
  assert.deepEqual(withBonuses, withoutBonuses);
  withBonuses.rows.forEach(row => displayPlanStats(plan, row));
  assert.deepEqual(withBonuses, withoutBonuses);

  const sirocco = characters.find(character => character.en === 'Sirocco');
  const civilian = classes.find(job => job.en === 'Civilian').id;
  const hunter = classes.find(job => job.en === 'Hunter').id;
  const myrmidon = classes.find(job => job.en === 'Myrmidon').id;
  let changedRolls = false, increasedGains = false, decreasedGains = false, sameTotalDifferentStats = false;
  for (const knownStats of [true, false]) {
    const route = createPlan({ characterId: sirocco.id, classId: civilian, mountId: '', level: 3,
      minimum: 6, phase: 0, rates: sirocco.growth.map(rate => rate + 5),
      stats: knownStats ? sirocco.base.slice() : Array(9).fill(null) },
    { seed: '0x580d2072', targetLevel: 45 });
    await simulatePlan(route);
    route.steps[3].kind = 'exam';
    route.steps[8].kind = 'exam';
    Object.assign(route.steps[18], { classId: myrmidon, classEdited: true });
    const baseline = await simulatePlan(route), saved = structuredClone(route);
    for (const indexes of [[5], [5, 22], null]) {
      const preview = await previewPlanClass(route, hunter, indexes);
      const committed = structuredClone(route);
      if (indexes === null) {
        Object.assign(committed, { classId: hunter, rates: null, mountId: '' });
        committed.steps.forEach(step => delete step.classEdited);
      } else {
        if (indexes.length === 1) committed.steps.slice(indexes[0] + 1).forEach(step => delete step.classEdited);
        indexes.forEach(index => Object.assign(committed.steps[index], { classId: hunter, classEdited: true }));
      }
      assert.deepEqual(preview.result, await simulatePlan(committed));
      assert.deepEqual(preview.plan, committed);
      assert.deepEqual(route, saved, 'Hovering must not edit the saved route');
      if (indexes) {
        assert.deepEqual(preview.result.rows.slice(0, 5), baseline.rows.slice(0, 5));
        assert.equal(preview.result.rows[5].classId, hunter);
        assert.equal(preview.result.rows[17].classId, hunter);
        assert.equal(preview.result.rows[18].classId, indexes.length === 1 ? hunter : myrmidon);
        assert.equal(preview.result.rows[22].classId, hunter);
        if (indexes.length === 1) assert.ok(preview.result.rows.slice(5).every(row => row.classId === hunter));
      } else assert.ok(preview.result.rows.every(row => row.classId === hunter));
      preview.result.rows.forEach((row, index) => {
        if (!baseline.rows[index]) {
          assert.equal(row.kind, 'level', 'A class skip can extend the tail with normal level-ups to reach the target');
          return;
        }
        const previous = baseline.rows[index], difference = compareGrowthRows(previous, row);
        const oldGains = (previous.preview || previous).gains, gains = (row.preview || row).gains;
        assert.deepEqual(difference.delta, gains.map((gain, stat) => gain - oldGains[stat]));
        assert.equal(difference.totalAfter, gains.reduce((sum, gain) => sum + gain, 0));
        changedRolls ||= JSON.stringify(difference.before.draws) !== JSON.stringify(difference.after.draws);
        increasedGains ||= difference.delta.some(delta => delta > 0);
        decreasedGains ||= difference.delta.some(delta => delta < 0);
        sameTotalDifferentStats ||= difference.changed && difference.totalBefore === difference.totalAfter;
        if (row.kind === 'exam') {
          assert.deepEqual(row.stats, row.beforeStats);
          assert.equal(row.level, row.beforeLevel);
          assert.deepEqual(difference.after.gains, row.preview.gains);
        }
      });
      const applied = structuredClone(route);
      applyPlanClass(applied, hunter, indexes);
      assert.deepEqual(await simulatePlan(applied), preview.result);
    }
  }
  assert.ok(changedRolls, 'Class previews must include changed minimum-gain rolls');
  assert.ok(increasedGains && decreasedGains, 'Compare individual gains, including offsetting increases and decreases');
  assert.ok(sameTotalDifferentStats, 'Highlight redistributed gains even when the total is unchanged');
  const rider = classes.find(job => job.en === 'Ornius Rider');
  const horseClass = classes.find(job => job.en === 'Light Cavalry');
  const chariot = classes.find(job => job.en === 'Charioteer');
  const foot = classes.find(job => job.en === 'Ornius Rider (dismounted)');
  assert.ok(foot);
  for (const job of classes) {
    const choices = mountChoices(job.id);
    assert.ok(choices.every(mount => mount.type === job.mountType));
    if (!job.mountType) assert.equal(choices.length, 0);
    if (job.mountType) assert.ok(mountTypeInfo(job.id)?.[1], `${job.en}: mount icon missing`);
    for (const family of mountFamilies(job.id)) {
      assert.equal(family.bonds.length, 5);
      assert.ok(!/[\u3400-\u9fff]/u.test(family.name));
    }
  }
  const ride = mounts.find(mount => mount.type === rider.mountType && mount.en === 'Meganius · Bond 5');
  const horse = mounts.find(mount => mount.en === 'Black Horse · Bond 5');
  const soldier = classes.find(job => job.en === 'Soldier');
  const overwritePlan = createPlan({ characterId: sirocco.id, classId: civilian, level: 3,
    minimum: 6, phase: 0, stats: sirocco.base.slice() }, { seed: '0x580d2072', targetLevel: 35 });
  await simulatePlan(overwritePlan);
  overwritePlan.steps[9].kind = 'exam';
  overwritePlan.steps[13].exams = 2;
  applyPlanClass(overwritePlan, rider.id, [9]);
  await simulatePlan(overwritePlan);
  applyPlanMount(overwritePlan, ride.id, [9]);
  const mountedBaseline = await simulatePlan(overwritePlan);
  const mountedSaved = structuredClone(overwritePlan);
  const overwritePreview = await previewPlanClass(overwritePlan, soldier.id, [8]);
  assert.deepEqual(overwritePlan, mountedSaved, 'Previewing a forward overwrite must not change the plan');
  applyPlanClass(overwritePlan, soldier.id, [8]);
  const overwritten = await simulatePlan(overwritePlan);
  assert.deepEqual(overwritten, overwritePreview.result);
  assert.deepEqual(overwritten.rows.slice(0, 8), mountedBaseline.rows.slice(0, 8));
  assert.ok(overwritten.rows.slice(8).every(row => row.classId === soldier.id));
  assert.ok(overwritePlan.steps.slice(8).every(step => !step.mountId), 'Incompatible mount displays must clear after changing class');
  assert.equal(overwritePlan.steps[9].kind, 'exam');
  assert.equal(overwritePlan.steps[13].exams, 2);
  assert.equal(overwritten.rows.at(-1).level, 35);
  applyPlanClass(overwritePlan, myrmidon, [18]);
  await simulatePlan(overwritePlan);
  applyPlanClass(overwritePlan, hunter, [8]);
  await simulatePlan(overwritePlan);
  assert.ok(overwritePlan.steps.slice(8).every(step => step.classId === hunter), 'Repeated edits at the same row must replace later changes');
  applyPlanClass(overwritePlan, civilian, [4]);
  await simulatePlan(overwritePlan);
  assert.ok(overwritePlan.steps.every(step => step.classId === civilian), 'Earlier edits must overwrite all later class boundaries');
  applyPlanClass(overwritePlan, rider.id, [18]);
  await simulatePlan(overwritePlan);
  applyPlanClass(overwritePlan, soldier.id);
  await simulatePlan(overwritePlan);
  assert.ok(overwritePlan.steps.every(step => step.classId === soldier.id), 'Starting class changes must replace old row overrides');
  console.log('Class overwrite: repeated row edits, earlier edits, starting class, later boundaries, skipped rows, exam counts, incompatible mounts and preview/apply parity passed.');
  assert.equal(compatibleMount(rider.id, horse.id), '');
  assert.equal(compatibleMount(foot.id, ride.id), '');
  assert.deepEqual(mountBonuses(chariot.id, horse.id), horse.growth.map(value => value * 2));
  const mountPlan = createPlan({ characterId: sirocco.id, classId: rider.id, mountId: '', level: 3, minimum: 6,
    phase: 0, rates: null, stats: sirocco.base.slice() }, { seed: '0x580d2072', targetLevel: 35 });
  await simulatePlan(mountPlan);
  mountPlan.steps[5].kind = 'exam';
  applyPlanClass(mountPlan, foot.id, [10]);
  applyPlanClass(mountPlan, rider.id, [13]);
  applyPlanClass(mountPlan, horseClass.id, [17]);
  applyPlanMount(mountPlan, horse.id, [17]);
  const unmounted = await simulatePlan(mountPlan), mountOriginal = structuredClone(mountPlan);
  const mountPreview = await previewPlanMount(mountPlan, ride.id, [4]);
  assert.deepEqual(mountPlan, mountOriginal, 'Mount previews must not change the saved plan');
  const appliedMount = structuredClone(mountPlan);
  applyPlanMount(appliedMount, ride.id, [4]);
  assert.deepEqual(await simulatePlan(appliedMount), mountPreview.result);
  assert.deepEqual(mountPreview.result.rows.slice(0, 4), unmounted.rows.slice(0, 4));
  assert.ok(mountPreview.result.rows.slice(4).some((row, index) => compareGrowthRows(unmounted.rows[index+4], row).changed));
  for (const index of [4, 5, 9, 13, 16]) assert.equal(mountPreview.plan.steps[index].mountId, ride.id);
  for (const index of [10, 11, 12]) assert.equal(mountPreview.plan.steps[index].mountId, '');
  assert.equal(mountPreview.plan.steps[17].mountId, horse.id);
  assert.ok(mountPreview.result.rows[5].preview, 'Skipped rows keep a mount-adjusted level-up preview');
  assert.throws(() => applyPlanMount(mountPlan, horse.id, [4]));
  const withoutMount = await previewPlanMount(mountPreview.plan, '', [4]);
  assert.deepEqual(withoutMount.result, unmounted);
  const baseRates = ratesFor({ ...mountPlan, classId: rider.id, mountId: '' });
  const withMountRates = ratesFor({ ...mountPlan, classId: rider.id, mountId: ride.id });
  assert.deepEqual(withMountRates.map((value, index) => value-baseRates[index]), ride.growth);
  const wildHorse = mounts.find(mount => mount.en === 'Wild Horse · Bond 5');
  const ferghananLow = mounts.find(mount => mount.en === 'Ferghanan Horse · Bond 1');
  const ferghananHigh = mounts.find(mount => mount.en === 'Ferghanan Horse · Bond 5');
  const horseRoute = createPlan({ characterId: sirocco.id, classId: civilian, level: 3, minimum: 6,
    phase: 0, stats: sirocco.base.slice() }, { seed: '0x580d2072', targetLevel: 45 });
  await simulatePlan(horseRoute);
  applyPlanClass(horseRoute, horseClass.id, [18]);
  await simulatePlan(horseRoute);
  applyPlanMount(horseRoute, ferghananLow.id, [18]);
  applyPlanMount(horseRoute, ferghananLow.id, [19]);
  applyPlanMount(horseRoute, ferghananHigh.id, [22]);
  horseRoute.steps[20].kind = 'exam';
  horseRoute.steps[21].exams = 2;
  const horseBaseline = await simulatePlan(horseRoute), horseSaved = structuredClone(horseRoute);
  const horsePreview = await previewPlanMount(horseRoute, wildHorse.id, [18]);
  assert.deepEqual(horseRoute, horseSaved, 'Hovering a replacement mount must not change stored overrides');
  assert.ok(horsePreview.plan.steps.slice(18).every(step => step.mountId === wildHorse.id), 'Mount selection must replace later species and bond overrides');
  assert.ok(horsePreview.result.rows.slice(19).some((row, offset) => compareGrowthRows(horseBaseline.rows[offset + 19], row).changed), 'Preview must include gains below the old mount boundary');
  applyPlanMount(horseRoute, wildHorse.id, [18]);
  assert.deepEqual(await simulatePlan(horseRoute), horsePreview.result);
  assert.deepEqual(horsePreview.result.rows.slice(0, 18), horseBaseline.rows.slice(0, 18));
  assert.equal(horseRoute.steps[20].kind, 'exam');
  assert.equal(horseRoute.steps[21].exams, 2);
  assert.ok(horsePreview.result.rows[20].preview);
  applyPlanMount(horseRoute, ferghananHigh.id, [24]);
  await simulatePlan(horseRoute);
  applyPlanMount(horseRoute, ferghananLow.id, [18]);
  await simulatePlan(horseRoute);
  assert.ok(horseRoute.steps.slice(18).every(step => step.mountId === ferghananLow.id), 'Repeated selections must replace later bond levels');
  applyPlanMount(horseRoute, '', [18]);
  await simulatePlan(horseRoute);
  assert.ok(horseRoute.steps.slice(18).every(step => step.mountId === ''), 'No mount must also clear later mount overrides');
  const dismountedHorse = classes.find(job => job.en === 'Light Cavalry (dismounted)');
  const mixedRoute = createPlan({ characterId: sirocco.id, classId: horseClass.id, mountId: ferghananLow.id,
    level: 3, minimum: 6, phase: 0, stats: sirocco.base.slice() }, { seed: '0x580d2072', targetLevel: 35 });
  await simulatePlan(mixedRoute);
  applyPlanClass(mixedRoute, dismountedHorse.id, [8]);
  applyPlanClass(mixedRoute, chariot.id, [11]);
  applyPlanClass(mixedRoute, rider.id, [18]);
  await simulatePlan(mixedRoute);
  applyPlanMount(mixedRoute, ferghananHigh.id, [5]);
  applyPlanMount(mixedRoute, '', [7]);
  applyPlanMount(mixedRoute, ferghananLow.id, [11]);
  applyPlanMount(mixedRoute, ride.id, [18]);
  const mixedSaved = structuredClone(mixedRoute);
  assert.throws(() => applyPlanMount(mixedRoute, ride.id, [5]));
  assert.deepEqual(mixedRoute, mixedSaved, 'An incompatible choice must not remove later assignments');
  applyPlanMount(mixedRoute, wildHorse.id);
  await simulatePlan(mixedRoute);
  for (const index of [0, 5, 7, 11, 17]) assert.equal(mixedRoute.steps[index].mountId, wildHorse.id);
  for (const index of [8, 9, 10]) assert.equal(mixedRoute.steps[index].mountId, '');
  assert.ok(mixedRoute.steps.slice(18).every(step => step.mountId === ride.id), 'A different mount type keeps its own assignments');
  assert.equal(mixedRoute.steps[18].mountEdited, true);
  assert.deepEqual(mountBonuses(chariot.id, mixedRoute.steps[11].mountId), wildHorse.growth.map(value => value * 2));
  const roundTrip = JSON.parse(JSON.stringify(mixedRoute));
  assert.deepEqual(await simulatePlan(roundTrip), await simulatePlan(mixedRoute), 'Saving and loading must not restore replaced mount overrides');
  applyPlanMount(mixedRoute, '');
  await simulatePlan(mixedRoute);
  assert.ok(mixedRoute.steps.slice(0, 18).every(step => !step.mountId));
  assert.ok(mixedRoute.steps.slice(18).every(step => step.mountId === ride.id));
  console.log('Mount overwrite: repeated species/bond edits, No mount, saved overrides, default mounts, dismount/remount, chariots, different mount types and preview/apply parity passed.');
  console.log('Mounts: class filtering, five bond levels, icons, growth bonuses, chariot multiplier, skip previews, inheritance, dismount/remount, later overrides and preview/apply parity passed.');
  console.log('Growth handoff: recorded levels, seed continuity, current selection, extension, skip/restore and saved plans passed.');
  console.log('Class display: Leda stat comparison, per-row classes, caps, unknown stats, persistence and unchanged growth simulation passed.');
  console.log('Class preview: per-stat gains, reroll continuity, skip previews, later class changes, batch edits and unchanged saved routes passed.');
} finally {
  globalThis.fetch = originalFetch;
}
