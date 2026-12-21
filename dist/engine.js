import { characters, classes, mounts } from './data.js';

const nativeOrder = [0, 1, 2, 4, 3, 7, 5, 6, 8];
const displayOrder = [0, 1, 2, 4, 3, 6, 7, 5, 8];
const zeros = Array(9).fill(0);
const unknown = Array(9).fill(null);
const peopleById = new Map(characters.map(item => [item.id, item]));
const classesById = new Map(classes.map(item => [item.id, item]));
const mountsById = new Map(mounts.map(item => [item.id, item]));
let compiled;
let core;

const moduleReady = () => compiled ||= fetch(new URL('./growth-core.wasm', import.meta.url)).then(response => response.arrayBuffer()).then(bytes => WebAssembly.compile(bytes));
const coreReady = () => core ||= moduleReady().then(module => WebAssembly.instantiate(module)).then(instance => instance.exports);

export function canUseClass(characterId, classId, phase = 0) {
  const person = peopleById.get(characterId);
  const job = classesById.get(classId);
  return person?.playable && !person.fixedLevel && job?.playable && !job.forbiddenCharacters.includes(characterId)
    && (classId !== 'JID_踊り子' || characterId === 'PID_レダ' || phase === 1);
}

export function ratesFor(config) {
  const person = peopleById.get(config.characterId);
  const job = classesById.get(config.classId);
  const mount = mountsById.get(config.mountId);
  const path = job.pathGrowth.find(([level]) => (config.level ?? 1) >= level)?.[1] || zeros;
  return person.growth.map((rate, index) => Math.max(0,
    (rate > 0 ? rate : job.baseGrowth[index]) + job.growth[index] + path[index]
    + (mount?.type === job.mountType ? mount.growth[index] * job.mountMultiplier : 0)
    + (config.passive === false ? 0 : person.passive)));
}

class Writer {
  constructor() { this.buffer = new ArrayBuffer(131072); this.view = new DataView(this.buffer); this.position = 0; }
  u32(value) { this.view.setUint32(this.position, value, true); this.position += 4; }
  number(value) { this.view.setFloat64(this.position, value ?? NaN, true); this.position += 8; }
  text(value) { const bytes = new TextEncoder().encode(value); this.u32(bytes.length); new Uint8Array(this.buffer, this.position, bytes.length).set(bytes); this.position += bytes.length; }
  stats(values) { nativeOrder.forEach(index => this.number(values[index])); }
  list(items, write) { this.u32(items.length); items.forEach(write); }
  optional(value, write) { this.u32(value != null ? 1 : 0); if (value != null) write(value); }
  bytes() { return this.buffer.slice(0, this.position); }
}

class Reader {
  constructor(view) { this.view = view; this.position = 0; }
  u32() { const value = this.view.getUint32(this.position, true); this.position += 4; return value; }
  number() { const value = this.view.getFloat64(this.position, true); this.position += 8; return Number.isNaN(value) ? null : value; }
  stats() { const values = Array.from({ length: 9 }, () => this.number()); return displayOrder.map(index => values[index]); }
  list(read) { return Array.from({ length: this.u32() }, read); }
  exam() { const value = this.u32() / 10000; const success = this.u32(); return { value, success: success === 2 ? null : success === 1 }; }
}

const deadMask = flags => nativeOrder.reduce((mask, index, bit) => mask | (flags?.[index] ? 1 << bit : 0), 0);
const capsFor = (person, job) => person.caps.map((cap, index) => Math.min(cap, job.caps[index]));

function writeCatalog(writer, person, jobs, selectedMounts) {
  writer.text(person.id);
  writer.list([person], item => {
    writer.text(item.id); writer.u32(item.level); writer.stats(item.base.map(value => value ?? 0)); writer.stats(item.growth); writer.stats(item.caps);
    writer.u32(item.minimum[0]); writer.u32(item.minimum[1]); writer.u32(item.serial); writer.stats(Array(9).fill(item.passive));
  });
  writer.list(jobs, item => {
    writer.text(item.id); writer.stats(item.base); writer.stats(item.baseGrowth); writer.stats(item.growth); writer.stats(item.caps); writer.stats(item.modifier);
    writer.text(item.mountType); writer.number(item.mountMultiplier); writer.list(item.pathGrowth, ([level, rates]) => { writer.u32(level); writer.stats(rates); });
  });
  writer.list(selectedMounts, item => { writer.text(item.id); writer.text(item.type); writer.stats(item.growth); });
}

export async function simulate(config) {
  const person = peopleById.get(config.characterId);
  if (person?.fixedLevel) throw Error('This ally has a fixed level and class.');
  const steps = config.steps || Array.from({ length: 10 }, () => ({ classId: config.classId }));
  if (steps.some(step => !canUseClass(config.characterId, step.classId || config.classId, config.phase || 0))) throw Error('This class is unavailable for the selected character and part.');
  const engine = await coreReady();
  const jobs = [...new Set([config.classId, ...steps.map(step => step.classId || config.classId)])].map(id => classesById.get(id));
  const selectedMounts = [...new Set([config.mountId, ...steps.map(step => step.mountId)].filter(Boolean))].map(id => mountsById.get(id));
  const writer = new Writer();
  writer.u32(4); writeCatalog(writer, person, jobs, selectedMounts);
  writer.u32(config.phase || 0); writer.u32(0); writer.u32(config.seed); writer.u32(config.level);
  writer.optional(config.minimum ?? person.minimum[config.phase || 0], value => writer.u32(value));
  writer.u32(deadMask(config.dead)); writer.optional(config.stats, values => writer.stats(values)); writer.number(config.chance ?? null); writer.stats(zeros); writer.list([], () => {});
  const startingRates = ratesFor(config);
  const delta = startingRates.map((rate, index) => (config.rates?.[index] ?? rate) - rate);
  let level = config.level;
  writer.list(steps, step => {
    const classId = step.classId || config.classId;
    const mountId = step.mountId ?? config.mountId ?? '';
    const isExam = step.kind === 'exam';
    writer.u32(isExam ? (step.chance != null ? 2 : 1) : 0);
    writer.text(classId); writer.text(mountId); writer.u32(0); writer.u32(step.exams || 0);
    if (isExam) {
      if (step.chance != null) { writer.text(classId); writer.number(step.chance); writer.stats(classesById.get(classId).examFloors); }
    } else {
      const condition = step.settlementLevel ?? level;
      const rates = step.rates || ratesFor({ ...config, classId, mountId, level: condition }).map((rate, index) => Math.max(0, rate + delta[index]));
      writer.u32(0); writer.u32(0); writer.u32(1); writer.u32(condition); writer.u32(1); writer.stats(rates); writer.u32(1); writer.stats(capsFor(person, classesById.get(classId)));
      level++;
    }
  });
  const bytes = writer.bytes();
  const pointer = engine.fefw_growth_session_prepare(bytes.byteLength);
  new Uint8Array(engine.memory.buffer, pointer, bytes.byteLength).set(new Uint8Array(bytes));
  const status = engine.fefw_growth_simulate();
  if (status) throw Error(status === 3 ? 'Enter all current stats to predict exam results.' : 'The growth configuration could not be simulated.');
  const reader = new Reader(new DataView(engine.memory.buffer, engine.fefw_growth_output_ptr(), engine.fefw_growth_output_len()));
  level = config.level;
  const rows = reader.list((_, index) => {
    const skipped = reader.list(() => reader.exam());
    const before = reader.u32(), after = reader.u32(), gains = reader.stats(), rates = reader.stats(), passes = reader.u32();
    const filled = reader.list(() => displayOrder.indexOf(reader.u32()));
    const draws = reader.list(() => ({ stat: displayOrder.indexOf(reader.u32()), pass: reader.u32(), value: reader.u32() / 10000 }));
    const exam = reader.exam(), stats = reader.stats(), step = steps[index];
    if (step.kind !== 'exam') level++;
    return { level, before, after, gains, rates, passes, filled, draws, examRoll: exam.value, examSuccess: exam.success, skipped, stats, classId: step.classId || config.classId, mountId: step.mountId ?? config.mountId ?? '', kind: step.kind || 'level' };
  });
  return { rows, seed: reader.u32(), stats: reader.stats() };
}

function observationBytes(config) {
  const writer = new Writer();
  const person = peopleById.get(config.characterId);
  const job = classesById.get(config.classId);
  const initialRates = ratesFor(config);
  const delta = initialRates.map((rate, index) => (config.rates?.[index] ?? rate) - rate);
  writer.stats(config.stats || unknown);
  nativeOrder.forEach(index => writer.u32(config.dead?.[index] ? 1 : 0));
  writer.u32(config.minimum ?? person.minimum[config.phase || 0]);
  writer.list(config.observations, (observed, index) => {
    writer.u32(0);
    writer.stats(ratesFor({ ...config, level: config.level + index }).map((rate, i) => Math.max(0, rate + delta[i])));
    writer.stats(capsFor(person, job)); writer.stats(observed);
  });
  writer.u32(0);
  return writer.bytes();
}

export async function findSeeds(config, onProgress = () => {}, signal) {
  if (!canUseClass(config.characterId, config.classId, config.phase || 0)) throw Error('This class is unavailable for the selected character and part.');
  signal?.throwIfAborted();
  const module = await moduleReady();
  signal?.throwIfAborted();
  const observations = observationBytes(config);
  const start = config.searchStart ?? 0, end = config.searchEnd ?? 0x80000000;
  const concurrency = config.concurrency ?? Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
  const span = Math.ceil((end - start) / concurrency);
  let processed = 0, matchCount = 0, lastProgress = 0;
  const seeds = [], workers = [];
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', abort, { once: true });
  try {
    await Promise.all(Array.from({ length: concurrency }, (_, index) => new Promise((resolve, reject) => {
      let cursor = start + index * span;
      const limit = Math.min(cursor + span, end);
      if (cursor >= limit) return resolve();
      const worker = new Worker(new URL('./seed-worker.js', import.meta.url), { type: 'module' });
      workers.push(worker);
      const cancel = () => reject(controller.signal.reason);
      controller.signal.addEventListener('abort', cancel, { once: true });
      let blockSize, count;
      const scan = () => {
        if (cursor >= limit) { controller.signal.removeEventListener('abort', cancel); worker.terminate(); resolve(); return; }
        count = Math.min(blockSize, limit - cursor);
        worker.postMessage({ kind: 'scan', start: cursor, count });
      };
      worker.onerror = event => { const error = Error(event.message); reject(error); controller.abort(error); };
      worker.onmessage = ({ data }) => {
        if (data.kind === 'error') { const error = Error(data.message); reject(error); controller.abort(error); return; }
        if (data.kind === 'ready') blockSize = data.blockSize;
        else {
          processed += count; cursor += count; matchCount += data.seeds.length;
          for (const seed of data.seeds) if (seeds.length < 1000) seeds.push(seed);
          const now = performance.now();
          if (now - lastProgress >= 50 || processed === end - start) {
            lastProgress = now;
            onProgress({ processed, total: end - start, found: matchCount });
          }
        }
        scan();
      };
      worker.postMessage({ kind: 'init', module, observations });
    })));
    return { seeds: seeds.sort((a, b) => a - b), matchCount, processed, total: end - start };
  } finally {
    workers.forEach(worker => worker.terminate());
    signal?.removeEventListener('abort', abort);
  }
}
