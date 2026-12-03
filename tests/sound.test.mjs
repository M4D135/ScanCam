import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVolume, volumeToGain, playScanBeep, primeAudio, startKeepAlive } from '../src/sound.js';

test('volume is bounded, quiet at zero, and provides a higher ceiling', () => {
  assert.equal(normalizeVolume('85'), 85);
  assert.equal(normalizeVolume(''), 70);
  assert.equal(normalizeVolume(NaN), 70);
  assert.equal(volumeToGain(-12), 0);
  assert.equal(volumeToGain(0), 0);
  assert.equal(volumeToGain(500), 0.6);
  assert.ok(volumeToGain(70) > 0.075);
  assert.ok(volumeToGain(30) < volumeToGain(70));
});

function audioContext() {
  const voices = [];
  const envelopes = [];
  return {
    state: 'running', currentTime: 10, destination: {}, voices, envelopes,
    createOscillator() {
      const voice = { frequencies: [], frequency: { setValueAtTime(value) { voice.frequencies.push(value); } }, stops: [],
        connect() {}, disconnect() {}, start() {}, stop(time) { this.stops.push(time); } };
      voices.push(voice); return voice;
    },
    createGain() {
      const values = [];
      envelopes.push(values);
      return { connect() {}, disconnect() {}, gain: {
        setValueAtTime(value, time) { values.push([value, time]); },
        linearRampToValueAtTime(value, time) { values.push([value, time]); },
        exponentialRampToValueAtTime(value, time) { values.push([value, time]); },
      }};
    },
  };
}

test('silent or blocked audio creates no voice; overlapping confirmations replace the voice', () => {
  const context = audioContext();
  assert.equal(playScanBeep(context, 0), false);
  assert.equal(context.voices.length, 0);
  assert.equal(playScanBeep({state:'suspended'}, 100), false);
  assert.equal(playScanBeep(context, 100), true);
  assert.ok(context.envelopes[0].every(([value]) => value >= 0 && value <= 0.6));
  assert.equal(playScanBeep(context, 40), true);
  assert.deepEqual(context.voices[0].stops, [10.19, undefined]);
  context.voices[0].onended();
  assert.equal(playScanBeep(context, 40), true);
  assert.deepEqual(context.voices[1].stops, [10.19, undefined]);
  context.voices[2].onended();
});

test('a new code rises, a repeat plays one note twice, a miss falls low', () => {
  const context = audioContext();
  assert.equal(playScanBeep(context, 70, 'new'), true);
  assert.equal(playScanBeep(context, 70, 'repeat'), true);
  assert.equal(playScanBeep(context, 70, 'miss'), true);
  assert.equal(playScanBeep(context, 70, 'inconnu'), true);
  const [rise, repeat, miss, fallback] = context.voices.map((voice) => voice.frequencies);
  assert.deepEqual(rise, [880, 1174]);
  assert.deepEqual(repeat, [1174, 1174]);
  assert.ok(miss[0] > miss[1] && miss[1] < 400);
  assert.deepEqual(fallback, rise);
  // The repeat goes silent between its two notes, so it is heard as two.
  assert.ok(context.envelopes[1].some(([value, time]) => value === 0 && time > 10.05 && time < 10.11));
  for (const envelope of context.envelopes) assert.ok(envelope.every(([value]) => value >= 0 && value <= volumeToGain(70) + 1e-9));
});

test('the wake-up notes stay far below hearing and do not replace a beep', () => {
  const context = audioContext();
  assert.equal(playScanBeep(context, 70), true);
  assert.equal(primeAudio(context), true);
  const awake = startKeepAlive(context);
  assert.ok(awake);
  assert.equal(context.voices.length, 3);
  for (const envelope of context.envelopes.slice(1)) assert.ok(envelope.every(([value]) => value > 0 && value < 0.001));
  assert.deepEqual(context.voices[1].frequencies, [30]);
  assert.deepEqual(context.voices[1].stops, [10.12]);
  awake.stop();
  assert.deepEqual(context.voices[2].stops, [undefined]);
  // The beep voice is still the one a new beep replaces.
  assert.equal(playScanBeep(context, 70), true);
  assert.deepEqual(context.voices[0].stops, [10.19, undefined]);
  assert.equal(primeAudio(null), false);
  assert.equal(startKeepAlive({ state: 'closed' }), null);
});
