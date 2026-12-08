// Reader preferences shared by the reader, popup, options and welcome pages.
// Stored in chrome.storage.sync so they follow the user across devices.
(function exposePreferences(root) {
  const KEY = 'readerPrefs';
  const DEFAULTS = Object.freeze({
    theme: 'auto',          // auto | light | sepia | dark
    font: 'serif',          // serif | sans | hyperlegible | dyslexic
    size: 19,               // px
    lineHeight: 1.7,
    width: 680,             // px measure of the text column
    defaultLevel: 'original', // original | simpler | detailed
    focusMode: false,
    showToc: true,
    voice: '',              // SpeechSynthesisVoice.voiceURI
    rate: 1,
  });
  const LIMITS = Object.freeze({
    size: [14, 28, 1],
    lineHeight: [1.3, 2.2, 0.1],
    width: [520, 900, 40],
    rate: [0.6, 2, 0.1],
  });
  const CHOICES = Object.freeze({
    theme: ['auto', 'light', 'sepia', 'dark'],
    font: ['serif', 'sans', 'hyperlegible', 'dyslexic'],
    defaultLevel: ['original', 'simpler', 'detailed'],
  });

  function clamp(value, [min, max]) {
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    return Math.round(Math.min(max, Math.max(min, number)) * 100) / 100;
  }

  function normalize(input) {
    const prefs = { ...DEFAULTS, ...(input || {}) };
    for (const [key, range] of Object.entries(LIMITS)) {
      const value = clamp(prefs[key], range);
      prefs[key] = value === null ? DEFAULTS[key] : value;
    }
    for (const [key, values] of Object.entries(CHOICES)) {
      if (!values.includes(prefs[key])) prefs[key] = DEFAULTS[key];
    }
    prefs.focusMode = Boolean(prefs.focusMode);
    prefs.showToc = Boolean(prefs.showToc);
    prefs.voice = String(prefs.voice || '');
    return Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, prefs[key]]));
  }

  function area() {
    const storage = root.chrome?.storage;
    return storage?.sync || storage?.local || null;
  }

  async function load() {
    const store = area();
    if (!store) return normalize();
    try {
      const result = await store.get(KEY);
      return normalize(result?.[KEY]);
    } catch {
      return normalize();
    }
  }

  async function save(patch) {
    const next = normalize({ ...(await load()), ...(patch || {}) });
    const store = area();
    if (store) await store.set({ [KEY]: next });
    return next;
  }

  async function reset() {
    const store = area();
    if (store) await store.remove(KEY);
    return normalize();
  }

  function onChange(callback) {
    const events = root.chrome?.storage?.onChanged;
    if (!events) return () => {};
    const listener = changes => {
      if (changes[KEY]) callback(normalize(changes[KEY].newValue));
    };
    events.addListener(listener);
    return () => events.removeListener(listener);
  }

  function step(prefs, key, direction) {
    const [, , increment] = LIMITS[key];
    return normalize({ ...prefs, [key]: prefs[key] + increment * direction })[key];
  }

  const api = { KEY, DEFAULTS, LIMITS, CHOICES, normalize, load, save, reset, onChange, step };
  root.LucidPrefs = api;
  if (typeof module === 'object') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
