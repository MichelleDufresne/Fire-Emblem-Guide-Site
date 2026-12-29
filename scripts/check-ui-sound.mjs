import assert from 'node:assert/strict';
import { setImmediate, setTimeout } from 'node:timers/promises';
import { createUiSound, defaultVolume } from '../dist/features/ui-sound.js';

const original = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
const cues = ['select', 'switch', 'confirm', 'back', 'open', 'error'];

async function checkOutput(sampleRate) {
  const played = [];
  let context, fadeTarget, stopTime, resumeCount = 0;
  globalThis.AudioContext = class {
    constructor() { context = this; this.sampleRate = sampleRate; }
    currentTime = 0;
    state = 'suspended';
    async resume() {
      resumeCount++;
      if (sampleRate === 48000 && resumeCount === 1) await setTimeout(220);
      else await Promise.resolve();
      this.state = 'running';
      this.onstatechange?.();
    }
    createBuffer(channels, frames, rate) {
      assert.equal(channels, 1);
      assert.equal(rate, sampleRate);
      const samples = new Float32Array(frames);
      return { getChannelData: () => samples };
    }
    createBufferSource() {
      return {
        connect(node) { this.output = node.gain; return node; },
        start() { played.push(this); },
        stop(time) { stopTime = time; }
      };
    }
    createGain() {
      return { connect() {}, gain: { setTargetAtTime(value) { fadeTarget = value; } } };
    }
  };

  const sound = createUiSound();
  sound.play('select');
  assert.equal(context, undefined);
  sound.unlock();
  sound.unlock();
  sound.play('switch');
  sound.play('move');
  assert.equal(played.length, 0);
  assert.equal(resumeCount, 1, 'Pointer and click share one pending resume');
  if (sampleRate === 48000) await setTimeout(240);
  await setImmediate();
  assert.equal(played.length, 1, 'First gesture should survive async resume');
  sound.play('unknown');
  sound.play('switch');
  sound.play('move');
  assert.equal(played.length, 1, 'Ignore unknown cues, fast repeats and focus during navigation');
  sound.setEnabled(false);
  assert.equal(fadeTarget, 0);
  assert.ok(stopTime > 0 && stopTime < .05);
  sound.play('confirm');
  assert.equal(played.length, 1);
  sound.setEnabled(true);

  const waveforms = [];
  for (const cue of cues) {
    context.currentTime += .4;
    sound.play(cue);
    assert.equal(played.length, waveforms.length + 2, cue);
    const source = played.at(-1);
    if (cue === 'switch') assert.equal(source.buffer, played[0].buffer, 'Reuse rendered sounds');
    const samples = source.buffer.getChannelData(0);
    assert.ok(samples.length > sampleRate * .02 && samples.length < sampleRate * .3, cue);
    assert.equal(source.output.value, defaultVolume / 100);
    const levels = samples.map(x => Math.abs(x * source.output.value));
    const peak = levels.reduce((max, x) => Math.max(max, x), 0);
    const onset = levels.subarray(0, Math.ceil(.002 * sampleRate));
    // Include the entire decay, using a fixed 100 ms reference across cues.
    const energy = wave => wave.reduce((sum, x) => sum + x * x, 0);
    const total = energy(levels);
    const rms = Math.sqrt(total / (.1 * sampleRate));
    const tail = energy(levels.subarray(Math.round(.04 * sampleRate)));
    assert.ok(peak / source.output.value < .66, cue + ' should have headroom at full volume');
    assert.ok(Math.max(...onset) < .085, cue + ' should start gently');
    assert.ok(peak > .40 && peak < .46, cue);
    assert.ok(rms > .21 && rms < .29, cue + ' should sound clear at the default level');
    assert.ok(tail > .38 * total, cue + ' should remain audible past the initial strike');
    // Bound the overlap with a fading previous press, even at maximum volume.
    const fadeFrames = Math.ceil(.012 * sampleRate);
    for (let i = 0; i < fadeFrames; i++) {
      assert.ok(Math.abs(samples[i]) + .66 * Math.exp(-i / (.002 * sampleRate)) < .8, cue);
    }
    assert.ok(samples[0] === 0 && Math.abs(samples.at(-1)) < .00001, cue);
    for (const other of waveforms) assert.notDeepEqual(samples, other, cue);
    waveforms.push(samples);
    source.onended();
    context.currentTime += .4;
    sound.play('move');
    assert.equal(played.at(-1), source, 'No sound for pointer or focus movement, even when idle');
  }
  context.state = 'suspended';
  sound.unlock();
  sound.play('select');
  sound.setEnabled(false);
  await setImmediate();
  assert.equal(played.length, cues.length + 1, 'Mute cancels pending playback');
  sound.setEnabled(true);
  sound.setVolume(22);
  sound.play('select');
  assert.equal(played.at(-1).output.value, .22);
  sound.setVolume(140);
  assert.equal(fadeTarget, 1);
  context.currentTime += .4;
  sound.play('confirm');
  assert.equal(played.at(-1).output.value, 1);
  sound.setVolume(-1);
  assert.equal(fadeTarget, 0);
  sound.setVolume(70);
  context.state = 'closed';
  const previous = context;
  const before = played.length;
  sound.unlock();
  sound.play('confirm');
  await setImmediate();
  assert.notEqual(context, previous);
  assert.equal(played.length, before + 1, 'Reset the clock when recreating the audio device');
  assert.notEqual(played.at(-1).buffer, played.at(-2).buffer);
  played.at(-1).onended();
  context.currentTime += .4;
  context.state = 'interrupted';
  sound.unlock();
  sound.play('move');
  sound.play('open');
  await setImmediate();
  assert.equal(played.length, before + 2, 'First action survives interruption');
  sound.play('select');
  context.currentTime += .065;
  sound.play('select');
  assert.equal(played.length, before + 4, 'Allow separate rapid button presses');
}

try {
  assert.equal(defaultVolume, 70);
  for (const output of [undefined, class { constructor() { throw Error('No device'); } }]) {
    globalThis.AudioContext = output;
    const sound = createUiSound();
    sound.unlock();
    sound.play('select');
  }
  for (const rate of [44100, 48000, 96000]) await checkOutput(rate);
} finally {
  if (original) Object.defineProperty(globalThis, 'AudioContext', original);
  else delete globalThis.AudioContext;
}
console.log('UI sounds passed at 44.1, 48 and 96 kHz.');
