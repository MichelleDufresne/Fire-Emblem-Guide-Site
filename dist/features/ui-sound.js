export const defaultVolume = 70;

// [start ms, pitch Hz, duration ms, relative strength]. The accents overlap
// so navigation, opening a panel and confirming each have a distinct rhythm.
const cues = {
  select:  [[0, 740, 132, 1]],
  switch:  [[0, 659, 80, .88], [52, 988, 115, .72]],
  open:    [[0, 587, 130, .85], [21, 880, 148, .5]],
  back:    [[0, 880, 68, .6], [39, 587, 119, .93]],
  confirm: [[0, 740, 106, .85], [74, 1109, 150, .64], [81, 1480, 110, .15]],
  error:   [[0, 659, 80, .9], [78, 587, 98, .72]]
};

function volumeGain(percent) {
  return Math.min(100, Math.max(0, percent)) / 100;
}

// Play a short mallet impact over a round, sustained wooden resonance.
// The upper partials fade first so the tail stays warm even on headphones.
function renderCue(context, notes) {
  const rate = context.sampleRate / 1000;
  const length = Math.max(...notes.map(([start, , duration]) => start + duration));
  const buffer = context.createBuffer(1, Math.ceil(length * rate), context.sampleRate);
  const samples = buffer.getChannelData(0);
  // Difference of two low-pass filters, with cutoffs in kHz.
  const low = 1 - Math.exp(-2 * Math.PI * 1.1 / rate);
  const high = 1 - Math.exp(-2 * Math.PI * 5.1 / rate);
  let seed = 17;
  for (const [start, pitch, duration, strength] of notes) {
    const first = Math.floor(start * rate);
    let slow = 0, fast = 0;
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * pitch * t / 1000;
      const attack = Math.sin(Math.PI / 2 * Math.min(t / 8, 1)) ** 3;
      const release = .5 + .5 * Math.cos(Math.PI * Math.max(0, (t / duration - .16) / .84));
      const body = Math.sin(phase) + .36 * Math.sin(phase / 2) * Math.exp(-t / 65);
      const bell = 1.04 * Math.sin(2 * phase) + .21 * Math.sin(3 * phase);
      // A few milliseconds of filtered noise give the button a tactile edge.
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = seed / 0x80000000 - 1;
      slow += low * (noise - slow);
      fast += high * (noise - fast);
      const strike = .48 * Math.sin(4.1 * phase) + .49 * Math.cos(3.3 * phase) + 2.9 * (fast - slow);
      const voice = body + bell * Math.exp(-t / 37) + strike * Math.exp(-t / 8);
      samples[first + i] += strength * attack * release * voice;
    }
  }
  // Preserve the relative accents and leave room for a crossfade on a fast press.
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.tanh(1.16 * samples[i]);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  const scale = .63 / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;
  return buffer;
}

export function createUiSound() {
  const buffers = new Map();
  let enabled = true, context, active, pending, resuming;
  let gain = volumeGain(defaultVolume);
  let lastCue, lastTime = -Infinity;

  function flushPending() {
    if (context.state !== 'running') return;
    const request = pending;
    pending = null;
    if (request && !globalThis.document?.hidden && performance.now() - request.time < 550) {
      play(request.cue);
    }
  }

  function ensureContext() {
    if (!enabled || !globalThis.AudioContext) return false;
    if (context && context.state !== 'closed') return true;
    try {
      // A replacement device may have a different sample rate and clock.
      context = new AudioContext({ latencyHint: 'interactive' });
      context.onstatechange = flushPending;
      buffers.clear();
      active = pending = resuming = null;
      lastTime = -Infinity;
      return true;
    } catch { return false; }
  }

  function bufferFor(cue) {
    if (!buffers.has(cue)) buffers.set(cue, renderCue(context, cues[cue]));
    return buffers.get(cue);
  }

  // This prepares samples only. Resume and playback still require a gesture.
  function prepare() {
    if (!ensureContext()) return;
    for (const cue of Object.keys(cues)) bufferFor(cue);
  }

  function unlock() {
    if (!ensureContext() || context.state === 'running' || resuming) return;
    try {
      const current = context;
      resuming = current.resume().then(() => {
        if (current === context) flushPending();
      }).catch(() => {
        if (current === context) pending = null;
      }).finally(() => {
        if (current === context) resuming = null;
      });
    } catch { /* Audio output unavailable. */ }
  }

  function fadeOut() {
    if (!active) return;
    const now = context.currentTime;
    active.volume.gain.setTargetAtTime(0, now, .002);
    active.source.stop(now + .012);
    active = null;
  }

  function play(cue) {
    if (!enabled || !context || !Object.hasOwn(cues, cue)) return;
    if (context.state !== 'running') {
      // Keep only the most recent action while the audio device wakes.
      pending = { cue, time: performance.now() };
      bufferFor(cue);
      return;
    }
    pending = null;
    const now = context.currentTime;
    if (cue === lastCue && now - lastTime < .045) return;
    const buffer = bufferFor(cue);
    fadeOut();
    const source = context.createBufferSource();
    const volume = context.createGain();
    volume.gain.value = gain;
    source.buffer = buffer;
    source.connect(volume).connect(context.destination);
    source.onended = () => {
      if (active?.source === source) active = null;
    };
    source.start();
    active = { source, volume };
    lastCue = cue;
    lastTime = now;
  }

  function setEnabled(value) {
    enabled = value;
    if (!enabled) {
      pending = null;
      fadeOut();
      lastTime = -Infinity;
    }
  }

  function setVolume(percent) {
    if (!Number.isFinite(percent)) return;
    gain = volumeGain(percent);
    if (active) active.volume.gain.setTargetAtTime(gain, context.currentTime, .008);
  }

  return { prepare, unlock, play, setEnabled, setVolume };
}
