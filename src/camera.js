/**
 * Camera controls use only capabilities advertised by the active video track.
 * No device identifiers or hardware settings are persisted by this module.
 *
 * References:
 * https://w3c.github.io/mediacapture-image/#mediatrackcapabilities-dictionary
 * https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getSettings
 */

const MODE_LABELS = Object.freeze({
  none: 'Désactivé',
  manual: 'Manuel',
  'single-shot': 'Automatique ponctuel',
  continuous: 'Automatique continu',
});

const DEFINITIONS = Object.freeze([
  { key: 'focusMode', label: 'Mise au point', type: 'select' },
  { key: 'focusDistance', label: 'Distance de mise au point', type: 'range',
    mode: 'focusMode', modes: ['manual'], help: 'Ajuste jusqu’à distinguer nettement les traits ou les petits carrés du code.' },
  { key: 'zoom', label: 'Zoom de la caméra', type: 'range',
    help: 'Garde le code entier et une marge autour de lui.' },
  { key: 'exposureMode', label: 'Exposition', type: 'select' },
  { key: 'exposureCompensation', label: 'Correction d’exposition', type: 'range', unit: 'EV',
    mode: 'exposureMode', modes: ['continuous', 'single-shot'],
    help: 'Diminue si une étiquette claire ou métallique semble surexposée.' },
  { key: 'exposureTime', label: 'Temps d’exposition', type: 'range', unit: '× 0,1 ms',
    mode: 'exposureMode', modes: ['manual'],
    help: 'Un temps plus court limite le flou de mouvement, mais demande davantage de lumière.' },
  { key: 'brightness', label: 'Luminosité de la caméra', type: 'range' },
  { key: 'contrast', label: 'Contraste de la caméra', type: 'range' },
  { key: 'sharpness', label: 'Netteté de la caméra', type: 'range' },
  { key: 'saturation', label: 'Saturation', type: 'range' },
  { key: 'whiteBalanceMode', label: 'Balance des blancs', type: 'select' },
  { key: 'colorTemperature', label: 'Température des couleurs', type: 'range', unit: 'K',
    mode: 'whiteBalanceMode', modes: ['manual'] },
  { key: 'torch', label: 'Éclairage de la caméra', type: 'checkbox' },
]);

const KEYS = new Set(DEFINITIONS.map(({ key }) => key));
const FOCUS_MODE = DEFINITIONS.find(({ key }) => key === 'focusMode');
const RESOLUTIONS = Object.freeze({
  hd: [1280, 720], fullhd: [1920, 1080], uhd: [3840, 2160],
});

function readTrack(track, method) {
  try {
    const value = typeof track?.[method] === 'function' ? track[method]() : null;
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function browserSupport() {
  try {
    const devices = globalThis.navigator?.mediaDevices;
    return typeof devices?.getSupportedConstraints === 'function'
      ? devices.getSupportedConstraints() : null;
  } catch {
    return null;
  }
}

function liveTrack(track) {
  return Boolean(track && track.readyState !== 'ended' && (!track.kind || track.kind === 'video'));
}

function modesFor(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((mode) => typeof mode === 'string' && Object.hasOwn(MODE_LABELS, mode)))]
    : [];
}

function rangeFor(value) {
  if (!value || !Number.isFinite(value.min) || !Number.isFinite(value.max) || value.min >= value.max) return null;
  return {
    min: value.min,
    max: value.max,
    // "any" means that the device has not specified a positive step. It does
    // not invent a hardware precision or round a continuous focus control.
    step: Number.isFinite(value.step) && value.step > 0 ? value.step : 'any',
  };
}

function hasTorchControl(value) {
  // Older Image Capture implementations used a boolean capability.
  return value === true || (Array.isArray(value) && value.includes(true) && value.includes(false));
}

function valueKnown(definition, value) {
  if (definition.type === 'range') return Number.isFinite(value);
  if (definition.type === 'select') return typeof value === 'string' && Object.hasOwn(MODE_LABELS, value);
  return typeof value === 'boolean';
}

function reasonForMode(definition) {
  if (definition.modes.includes('manual')) {
    if (definition.mode === 'focusMode') return 'Passe la mise au point en mode manuel pour ajuster la distance.';
    if (definition.mode === 'whiteBalanceMode') return 'Passe la balance des blancs en mode manuel pour ajuster la température.';
    return 'Passe l’exposition en mode manuel pour ajuster sa durée.';
  }
  return 'Passe l’exposition en mode automatique pour ajuster sa correction.';
}

function describe(track, supportedConstraints, forceInactive = false) {
  const active = !forceInactive && liveTrack(track);
  const capabilities = active ? readTrack(track, 'getCapabilities') : {};
  const rawSettings = active ? readTrack(track, 'getSettings') : {};
  // Expose only presentation values. deviceId/groupId never leave the module.
  const settings = {};
  for (const key of ['width', 'height', 'frameRate', ...KEYS]) {
    if (Object.hasOwn(rawSettings, key)) settings[key] = rawSettings[key];
  }
  const canApply = active && typeof track.applyConstraints === 'function';
  const controls = [];
  // Focus (and exposure) on a point of the picture: Chrome on Android, with an automatic focus mode.
  const pointModes = modesFor(capabilities.focusMode).filter((mode) => mode === 'single-shot' || mode === 'continuous');
  const pointFocus = canApply && supportedConstraints?.pointsOfInterest === true && pointModes.length > 0;

  for (const definition of DEFINITIONS) {
    const { key, label, type } = definition;
    if (supportedConstraints && supportedConstraints[key] !== true) continue;
    const capability = capabilities[key];
    let details;
    if (type === 'select') {
      const values = modesFor(capability);
      if (values.length < 2) continue;
      details = { options: values.map((value) => ({ value, label: MODE_LABELS[value] })) };
    } else if (type === 'range') {
      details = rangeFor(capability);
      if (!details) continue;
    } else if (!hasTorchControl(capability)) continue;

    if (definition.mode) {
      const possibleModes = new Set([...modesFor(capabilities[definition.mode]), rawSettings[definition.mode]]);
      if (!definition.modes.some((mode) => possibleModes.has(mode))) continue;
    }

    const known = valueKnown(definition, rawSettings[key]);
    const inRange = !known || type !== 'range' || (rawSettings[key] >= details.min && rawSettings[key] <= details.max);
    const advertisedMode = !known || type !== 'select' || details.options.some((option) => option.value === rawSettings[key]);
    const modeEnabled = !definition.mode || definition.modes.includes(rawSettings[definition.mode]);
    const disabled = !canApply || !known || !inRange || !advertisedMode || !modeEnabled;
    let help = definition.help || '';
    if (!canApply) help = 'Ce navigateur ne permet pas de modifier les réglages de cette caméra.';
    else if (!known) help = 'La caméra ne communique pas la valeur actuelle de ce réglage.';
    else if (!inRange || !advertisedMode) help = 'La valeur actuelle ne correspond pas aux possibilités annoncées par la caméra.';
    else if (!modeEnabled) help = reasonForMode(definition);
    controls.push({
      key, label, type, ...details,
      value: known ? rawSettings[key] : null,
      disabled, help, unit: definition.unit || '',
    });
  }

  const dimensions = Number.isFinite(settings.width) && Number.isFinite(settings.height)
    ? `${settings.width} × ${settings.height}` : '';
  const cadence = Number.isFinite(settings.frameRate) && settings.frameRate > 0
    ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(settings.frameRate)} i/s` : '';
  const summary = !active ? 'Caméra arrêtée' : [dimensions, cadence].filter(Boolean).join(' · ') || 'Caméra active';
  return {
    active, controls, settings, summary, pointFocus,
    adjustable: controls.some(({ disabled }) => !disabled),
    reason: !active ? 'Active la webcam pour accéder à ses réglages.'
      : !canApply ? 'Les réglages matériels ne sont pas disponibles dans ce navigateur.'
        : controls.length === 0 ? 'Cette caméra ne propose pas de réglages matériels accessibles au navigateur.' : '',
  };
}

/** Inspect the active camera without requesting permissions or changing it. */
export function describeCamera(track, { supportedConstraints = browserSupport() } = {}) {
  return describe(track, supportedConstraints);
}

/**
 * Build the video part of a getUserMedia request; the caller supplies audio:false.
 * Sizes/rates are preferences, not promises. Display the actual getSettings()
 * values after opening the camera. "auto" lets the browser choose the size.
 */
export function buildVideoConstraints({ deviceId = '', resolution = 'auto', frameRate = 15 } = {}) {
  if (typeof deviceId !== 'string') throw new TypeError('Identifiant de caméra invalide.');
  if (resolution !== 'auto' && !Object.hasOwn(RESOLUTIONS, resolution)) throw new TypeError('Résolution inconnue.');
  const rate = typeof frameRate === 'string' && /^(15|30)$/u.test(frameRate) ? Number(frameRate) : frameRate;
  if (rate !== 15 && rate !== 30) throw new TypeError('Cadence inconnue.');
  const constraints = {
    frameRate: { ideal: rate, max: 30 },
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
  };
  if (resolution !== 'auto') {
    const [width, height] = RESOLUTIONS[resolution];
    constraints.width = { ideal: width };
    constraints.height = { ideal: height };
  }
  return constraints;
}

function copy(value) {
  // Constraint dictionaries contain only structured data. Make an independent
  // copy so neither this module nor a browser mock can mutate another call.
  return JSON.parse(JSON.stringify(value));
}

function controlError(message, name = 'NotSupportedError', cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.name = name;
  return error;
}

function normalize(control, value) {
  if (control.type === 'range') {
    const numeric = typeof value === 'number' ? value
      : typeof value === 'string' && value.trim() && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(value.trim())
        ? Number(value) : NaN;
    if (!Number.isFinite(numeric)) throw controlError(`${control.label} : valeur numérique invalide.`, 'TypeError');
    let bounded = Math.min(control.max, Math.max(control.min, numeric));
    if (typeof control.step === 'number') {
      const lastStep = Math.floor((control.max - control.min) / control.step + 1e-9);
      const step = Math.min(lastStep, Math.max(0, Math.round((bounded - control.min) / control.step)));
      bounded = control.min + step * control.step;
    }
    return Number(Math.min(control.max, Math.max(control.min, bounded)).toPrecision(12));
  }
  if (control.type === 'select') {
    if (!control.options.some((option) => option.value === value)) throw controlError(`${control.label} : mode indisponible.`, 'TypeError');
    return value;
  }
  if (typeof value !== 'boolean') throw controlError(`${control.label} : valeur invalide.`, 'TypeError');
  return value;
}

function sameValue(actual, expected) {
  return typeof expected === 'number'
    ? Number.isFinite(actual) && Math.abs(actual - expected) <= Math.max(0.000001, Math.abs(expected) * 0.000001)
    : actual === expected;
}

function removeKeys(constraints, keys) {
  for (const key of keys) delete constraints[key];
  if (Array.isArray(constraints.advanced)) {
    constraints.advanced = constraints.advanced.map((entry) => {
      const result = { ...entry };
      for (const key of keys) delete result[key];
      return result;
    }).filter((entry) => Object.keys(entry).length);
    if (!constraints.advanced.length) delete constraints.advanced;
  }
}

/** Value of a setting carried in the advanced set, or undefined. */
function carriedValue(constraints, key) {
  for (const entry of constraints?.advanced || []) {
    if (Object.hasOwn(entry, key) && (typeof entry[key] === 'number' || typeof entry[key] === 'boolean')) return entry[key];
  }
  return undefined;
}

/**
 * Settings carried along from earlier requests (zoom, lamp, brightness…) that
 * the camera no longer holds. Modes and the values that depend on them are left
 * out: automatic modes change them on their own.
 */
function drift(constraints, settings, expected = {}) {
  return DEFINITIONS.filter((definition) => {
    const { key } = definition;
    if (definition.mode || definition.type === 'select' || Object.hasOwn(expected, key)) return false;
    const asked = carriedValue(constraints, key);
    return asked !== undefined && valueKnown(definition, settings[key]) && !sameValue(settings[key], asked);
  }).map(({ key }) => key);
}

/** The same constraints, with the actual value in place of each carried value that no longer holds. */
function settle(constraints, settings, expected = {}) {
  const keys = drift(constraints, settings, expected);
  return keys.length ? mergeValues(constraints, Object.fromEntries(keys.map((key) => [key, settings[key]])), settings) : constraints;
}

function mergeValues(base, values, settings) {
  const result = copy(base);
  const replaced = new Set(Object.keys(values));
  const effective = { ...settings, ...values };
  // A manual value must not keep being imposed after re-enabling automation.
  for (const definition of DEFINITIONS) {
    if (definition.mode && Object.hasOwn(values, definition.mode) && !definition.modes.includes(effective[definition.mode])) {
      replaced.add(definition.key);
    }
  }
  removeKeys(result, replaced);
  const additions = {};
  for (const definition of DEFINITIONS) {
    if (!Object.hasOwn(values, definition.key)) continue;
    if (definition.mode && !definition.modes.includes(effective[definition.mode])) continue;
    additions[definition.key] = values[definition.key];
  }
  // Image Capture implementations commonly expose these properties through
  // advanced constraints. An optional set can be ignored, so getSettings() is
  // always checked below; a resolved promise alone never counts as success.
  // Every setting goes in one set: WebKit (iPhone) applies only the first
  // advanced set, so the lamp asked after a zoom (or a zoom with the lamp on)
  // was ignored when each setting had a set of its own.
  const merged = Object.assign({}, ...(result.advanced || []), additions);
  delete result.advanced;
  if (Object.keys(merged).length) result.advanced = [merged];
  return result;
}

function callSafely(callback, ...args) {
  try { callback?.(...args); } catch { /* A rendering error must not poison the settings queue. */ }
}

/**
 * Owns settings for one track. Call destroy() before replacing/stopping it.
 * set() and reset() serialize requests and resolve to the actual camera state.
 * Unsupported, refused or ignored changes reject; onChange still refreshes the
 * real values and onError receives the same error. Aborted old tracks never
 * emit stale callbacks. destroy() deliberately does not stop the track itself.
 */
export function createCameraController(track, {
  onChange, onError, supportedConstraints = browserSupport(),
} = {}) {
  let destroyed = false;
  let queue = Promise.resolve();
  let operations = 0;
  const initial = describe(track, supportedConstraints);
  const initialConstraints = copy(readTrack(track, 'getConstraints'));
  let acceptedConstraints = copy(initialConstraints);
  const changed = new Set();

  function assertActive() {
    if (destroyed || !liveTrack(track)) throw controlError('La caméra a été arrêtée ou remplacée.', 'AbortError');
    if (typeof track.applyConstraints !== 'function') throw controlError('Ce navigateur ne permet pas de régler la caméra.');
  }

  function snapshot() {
    return describe(track, supportedConstraints, destroyed);
  }

  function enqueue(operation, metadata) {
    operations += 1;
    const pending = queue.then(async () => {
      try {
        assertActive();
        const result = await operation();
        assertActive();
        callSafely(onChange, result, { ...metadata, status: 'applied' });
        return result;
      } catch (error) {
        if (destroyed || !liveTrack(track)) throw controlError('La caméra a été arrêtée ou remplacée.', 'AbortError');
        const current = snapshot();
        callSafely(onChange, current, { ...metadata, status: 'failed' });
        callSafely(onError, error, current);
        throw error;
      }
    }).finally(() => { operations -= 1; });
    // Catch only the queue tail. The promise returned to the UI still rejects.
    queue = pending.catch(() => {});
    return pending;
  }

  /** Some hardware reports a change shortly after applyConstraints resolves: wait a little, bounded. */
  async function observe(pending) {
    let current = snapshot();
    for (const delay of [40, 80, 120]) {
      if (!pending(current.settings)) break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      assertActive();
      current = snapshot();
    }
    return current;
  }

  /**
   * After a request the camera did not take: ask again for the accepted values.
   * One that still does not hold (a lamp a hot phone can no longer light) is
   * replaced by the actual value: WebKit drops a whole set over a single value
   * it cannot apply, and that value would sink every later request.
   */
  async function restore() {
    try { await track.applyConstraints(copy(acceptedConstraints)); } catch { /* The camera keeps its state. */ }
    assertActive();
    let after = await observe((settings) => drift(acceptedConstraints, settings).length > 0);
    const keys = drift(acceptedConstraints, after.settings);
    if (!keys.length) return;
    // Of these values only the lamp stops holding (heat). A dropped set takes the
    // zoom along: try without the lamp first, before giving the zoom up too.
    if (keys.includes('torch') && keys.length > 1) {
      const lampOut = mergeValues(acceptedConstraints, { torch: after.settings.torch }, after.settings);
      try { await track.applyConstraints(copy(lampOut)); } catch { /* Idem. */ }
      assertActive();
      after = await observe((settings) => drift(lampOut, settings).length > 0);
      if (!drift(lampOut, after.settings).length) {
        acceptedConstraints = lampOut;
        return;
      }
    }
    acceptedConstraints = settle(acceptedConstraints, after.settings);
    try { await track.applyConstraints(copy(acceptedConstraints)); } catch { /* Idem. */ }
    assertActive();
  }

  /** `again`, when given, builds the request once more if a carried value that no longer holds sank it. */
  async function apply(next, expected, label, again) {
    try {
      await track.applyConstraints(copy(next));
    } catch (cause) {
      assertActive();
      throw controlError(`${label} : la caméra a refusé ce réglage.`, cause?.name || 'OperationError', cause);
    }
    assertActive();
    const missing = (settings) => Object.entries(expected).filter(([key, value]) => !sameValue(settings[key], value));
    // Never pretend a missing value was applied.
    const current = await observe((settings) => missing(settings).length > 0 || drift(next, settings, expected).length > 0);
    const unapplied = missing(current.settings);
    if (unapplied.length) {
      // Do not carry an ignored request into later edits. Preserve any actual
      // value returned by the device instead of the requested slider value.
      const actual = {};
      for (const key of Object.keys(expected)) {
        const definition = DEFINITIONS.find((entry) => entry.key === key);
        if (definition && valueKnown(definition, current.settings[key])) actual[key] = current.settings[key];
      }
      removeKeys(acceptedConstraints, new Set(Object.keys(expected).filter((key) => !Object.hasOwn(actual, key))));
      acceptedConstraints = mergeValues(acceptedConstraints, actual, current.settings);
      // The set is all or nothing: an ignored request can take the settings it
      // carried along with it (the zoom, with a lamp that would not light).
      const held = acceptedConstraints;
      await restore();
      // That lamp is now recorded as out: the zoom gets a second chance without it.
      if (again && acceptedConstraints !== held) return apply(again(), expected, label);
      throw controlError(`${label} : la caméra n’a pas confirmé ce réglage. Les valeurs affichées restent celles de la caméra.`, 'NotSupportedError');
    }
    // Applied. A carried value the camera dropped meanwhile is not asked for again.
    acceptedConstraints = settle(next, current.settings, expected);
    return current;
  }

  function set(key, value) {
    return enqueue(async () => {
      const current = snapshot();
      const control = current.controls.find((entry) => entry.key === key);
      if (!control) throw controlError('Ce réglage n’est pas disponible sur cette caméra.');
      if (control.disabled) throw controlError(control.help || 'Ce réglage n’est pas disponible dans le mode actuel.');
      const requested = normalize(control, value);
      changed.add(key);
      const build = () => mergeValues(acceptedConstraints, { [key]: requested }, snapshot().settings);
      return apply(build(), { [key]: requested }, control.label, build);
    }, { type: 'set', key });
  }

  function reset() {
    return enqueue(async () => {
      if (!changed.size) return snapshot();
      const values = {};
      for (const definition of DEFINITIONS) {
        const key = definition.key;
        // Restore the initial hardware values we could actually observe. In
        // automatic modes do not freeze the changing exposure/focus values.
        if (!valueKnown(definition, initial.settings[key])) continue;
        if (definition.mode && !definition.modes.includes(initial.settings[definition.mode])) continue;
        if (initial.controls.some((control) => control.key === key) || changed.has(key)) {
          values[key] = initial.settings[key];
        }
      }
      const next = mergeValues(initialConstraints, values, initial.settings);
      const current = await apply(next, values, 'Réinitialisation');
      changed.clear();
      return current;
    }, { type: 'reset' });
  }

  /**
   * Focus, and meter the exposure, on a point of the picture (0–1 from its top
   * left corner): a single focus when the camera offers one, continuous focus
   * otherwise or when asked. Any manual focus distance gives way.
   */
  function focusAt(x, y, { mode } = {}) {
    return enqueue(async () => {
      if (!snapshot().pointFocus) throw controlError('Cette caméra ne permet pas de choisir où faire la mise au point.');
      const modes = modesFor(readTrack(track, 'getCapabilities').focusMode);
      const focusMode = mode && modes.includes(mode) ? mode : modes.includes('single-shot') ? 'single-shot' : 'continuous';
      const unit = (value) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0.5));
      for (let attempt = 0; ; attempt += 1) {
        const next = copy(acceptedConstraints);
        removeKeys(next, new Set(['pointsOfInterest', 'focusMode', 'focusDistance']));
        next.advanced = [Object.assign({}, ...(next.advanced || []), { pointsOfInterest: [{ x: unit(x), y: unit(y) }], focusMode })];
        try {
          await track.applyConstraints(copy(next));
        } catch (cause) {
          assertActive();
          throw controlError('Mise au point : la caméra a refusé ce point.', cause?.name || 'OperationError', cause);
        }
        assertActive();
        // The point rides in the set of the zoom and the lamp: a camera that drops
        // the set takes them along. Put them back rather than record the point.
        // A set dropped without a trace shows in the focus mode, when reported.
        const reported = (settings) => valueKnown(FOCUS_MODE, settings.focusMode);
        const dropped = (settings) => drift(next, settings).length > 0 ||
          (reported(settings) && settings.focusMode !== focusMode);
        const current = await observe(dropped);
        if (!dropped(current.settings)) {
          // Unconfirmed (no focus mode reported), the point is not carried into later requests.
          if (reported(current.settings)) acceptedConstraints = next;
          // « Réglages de départ » then gives back the starting focus, without the point.
          changed.add('focusMode');
          return current;
        }
        const held = acceptedConstraints;
        await restore();
        // A lamp the phone put out sank the point: once recorded as out, try once more.
        if (attempt || acceptedConstraints === held) {
          throw controlError('Mise au point : la caméra n’a pas appliqué ce point.', 'NotSupportedError');
        }
      }
    }, { type: 'focus' });
  }

  function destroy() {
    destroyed = true;
    track?.removeEventListener?.('ended', destroy);
  }
  track?.addEventListener?.('ended', destroy, { once: true });

  /** True while a request is queued or under way: the lamp may blink off meanwhile. */
  const busy = () => operations > 0;

  return Object.freeze({ set, reset, focusAt, destroy, busy, describe: snapshot });
}
