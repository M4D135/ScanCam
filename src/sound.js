/** A short confirmation tone, with one active voice and a bounded output. */
const activeVoices = new WeakMap();

export function normalizeVolume(value, fallback = 70) {
  const parsed = typeof value === 'string' && !value.trim() ? NaN : Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, Math.round(parsed))) : fallback;
}

export function volumeToGain(value) {
  // A perceptual curve provides useful adjustment at the quiet end. The
  // maximum is eight times the old fixed peak (0.075), without digital clipping.
  return 0.6 * (normalizeVolume(value) / 100) ** 2;
}

// Notes per signal, as [frequency, start, end] in seconds. A new code rises,
// a code already in the list repeats one note, nothing read falls low.
const TONES = {
  new: { type: 'sine', notes: [[880, 0, 0.08], [1174, 0.08, 0.17]], end: 0.19 },
  repeat: { type: 'sine', notes: [[1174, 0, 0.055], [1174, 0.105, 0.17]], end: 0.19 },
  miss: { type: 'triangle', notes: [[392, 0, 0.09], [262, 0.09, 0.26]], end: 0.28 },
};

export function playScanBeep(context, volume, kind = 'new') {
  const peak = volumeToGain(volume);
  if (!context || context.state !== 'running' || peak <= 0) return false;
  const previous = activeVoices.get(context);
  if (previous) {
    try { previous.stop(); } catch { /* The previous voice already ended. */ }
  }
  const tone = TONES[kind] || TONES.new;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;
  oscillator.type = tone.type;
  gain.gain.setValueAtTime(0, now);
  for (const [frequency, from, to] of tone.notes) {
    oscillator.frequency.setValueAtTime(frequency, now + from);
    // Separate notes get their own attack; joined notes keep one envelope.
    if (from === 0 || tone.notes.some(([, , previousEnd]) => previousEnd < from && from - previousEnd > 0.01)) {
      gain.gain.setValueAtTime(0, now + from);
      gain.gain.linearRampToValueAtTime(peak, now + from + 0.008);
    }
    gain.gain.setValueAtTime(peak, now + to - 0.01);
    const last = to === tone.notes.at(-1)[2];
    if (last) gain.gain.exponentialRampToValueAtTime(0.001, now + to);
    else if (tone.notes.some(([, start]) => start > to + 0.01)) gain.gain.linearRampToValueAtTime(0, now + to);
  }
  gain.gain.linearRampToValueAtTime(0, now + tone.end - 0.005);
  oscillator.connect(gain);
  gain.connect(context.destination);
  activeVoices.set(context, oscillator);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
    if (activeVoices.get(context) === oscillator) activeVoices.delete(context);
  };
  oscillator.start(now);
  oscillator.stop(now + tone.end);
  return true;
}

// About -74 dB at 30 Hz: far below hearing, and below what a phone speaker
// plays, yet enough for the phone to keep its audio output switched on.
const AWAKE_GAIN = 0.0002;

function quietNote(context, duration) {
  if (!context || context.state === 'closed') return null;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(30, now);
  gain.gain.setValueAtTime(AWAKE_GAIN, now);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  oscillator.start(now);
  if (duration) oscillator.stop(now + duration);
  return oscillator;
}

/** Wakes the audio output inside a tap, so the next beep is not cut. */
export function primeAudio(context) {
  return Boolean(quietNote(context, 0.12));
}

/** Keeps the output awake until stop(); null when no sound can be made. */
export function startKeepAlive(context) {
  const oscillator = quietNote(context, 0);
  if (!oscillator) return null;
  return { stop() { try { oscillator.stop(); } catch { /* Already stopped. */ } } };
}
