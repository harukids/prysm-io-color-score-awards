/**
 * Presentation builder config — data-driven deck.
 * Phase 1: opening / worst / best / ending (+ placeholders for later slides).
 */

export const MAX_WORST_COUNT = 3;
export const MAX_BEST_COUNT = 5;

export const PRESENTATION_CONFIG_KEY = 'prysm-presentation-config-v1';

/** @typedef {'countdown'|'countup'} OrderMode */

export const SLIDE_CATALOG = {
  opening: { id: 'opening', label: 'OPENING', phase: 1 },
  overview: { id: 'overview', label: 'OVERVIEW', phase: 2, placeholder: true },
  worst: { id: 'worst', label: 'WORST', phase: 1 },
  best: { id: 'best', label: 'BEST', phase: 1 },
  winners: { id: 'winners', label: 'WINNERS', phase: 2, placeholder: true },
  distribution: { id: 'distribution', label: 'COLOR DISTRIBUTION', phase: 2, placeholder: true },
  finalResults: { id: 'finalResults', label: 'FINAL RESULTS', phase: 2, placeholder: true },
  ending: { id: 'ending', label: 'ENDING', phase: 1 },
  customImage: { id: 'customImage', label: 'CUSTOM IMAGE', phase: 3, placeholder: true },
  customText: { id: 'customText', label: 'CUSTOM TEXT', phase: 3, placeholder: true }
};

let _uid = 0;
export function newSlideUid() {
  _uid += 1;
  return `s${Date.now().toString(36)}_${_uid}`;
}

export function defaultOpeningSettings() {
  return {
    mainTitle: 'PRYSM iO',
    subTitle: 'COLOR SCORE AWARDS',
    eventName: '',
    date: '',
    organizer: ''
  };
}

export function defaultEndingSettings() {
  return {
    mainTitle: 'PRYSM iO',
    subTitle: 'COLOR SCORE AWARDS',
    thankYou: 'Thank you',
    eventName: '',
    date: ''
  };
}

export function defaultWorstSettings() {
  return {
    count: MAX_WORST_COUNT,
    /** @type {OrderMode} */
    order: 'countdown'
  };
}

export function defaultBestSettings() {
  return {
    count: MAX_BEST_COUNT,
    /** @type {OrderMode} */
    order: 'countdown'
  };
}

function makeSlide(type, enabled, settings) {
  return {
    uid: newSlideUid(),
    type,
    enabled: !!enabled,
    settings: settings || {}
  };
}

/** Default deck for Phase 1 (+ disabled Phase2/3 placeholders). */
export function defaultPresentationConfig() {
  return {
    version: 1,
    slides: [
      makeSlide('opening', true, defaultOpeningSettings()),
      makeSlide('overview', false, { showCount: true, showAvg: true, showMedian: true }),
      makeSlide('worst', true, defaultWorstSettings()),
      makeSlide('best', true, defaultBestSettings()),
      makeSlide('winners', false, {}),
      makeSlide('distribution', false, {}),
      makeSlide('finalResults', false, {}),
      makeSlide('ending', true, defaultEndingSettings())
    ]
  };
}

export function clampWorstCount(n) {
  const v = Number(n);
  const base = Number.isFinite(v) ? v : MAX_WORST_COUNT;
  return Math.max(1, Math.min(MAX_WORST_COUNT, Math.floor(base)));
}

export function clampBestCount(n) {
  const v = Number(n);
  const base = Number.isFinite(v) ? v : MAX_BEST_COUNT;
  return Math.max(1, Math.min(MAX_BEST_COUNT, Math.floor(base)));
}

export function normalizeOrder(order) {
  return order === 'countup' ? 'countup' : 'countdown';
}

/** Sanitize unknown / partial configs into a usable deck. */
export function normalizePresentationConfig(raw) {
  const base = defaultPresentationConfig();
  if (!raw || typeof raw !== 'object') return base;
  const slidesIn = Array.isArray(raw.slides) ? raw.slides : [];
  if (!slidesIn.length) return base;

  const slides = slidesIn.map((s) => {
    const type = SLIDE_CATALOG[s?.type] ? s.type : 'customText';
    const cat = SLIDE_CATALOG[type];
    let settings = { ...(s.settings || {}) };
    if (type === 'opening') settings = { ...defaultOpeningSettings(), ...settings };
    if (type === 'ending') settings = { ...defaultEndingSettings(), ...settings };
    if (type === 'worst') {
      settings = {
        ...defaultWorstSettings(),
        ...settings,
        count: clampWorstCount(settings.count),
        order: normalizeOrder(settings.order)
      };
    }
    if (type === 'best') {
      settings = {
        ...defaultBestSettings(),
        ...settings,
        count: clampBestCount(settings.count),
        order: normalizeOrder(settings.order)
      };
    }
    return {
      uid: typeof s.uid === 'string' && s.uid ? s.uid : newSlideUid(),
      type,
      enabled: cat?.placeholder ? !!s.enabled : s.enabled !== false,
      settings
    };
  });

  return { version: 1, slides };
}

export function loadPresentationConfig() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRESENTATION_CONFIG_KEY) || 'null');
    return normalizePresentationConfig(raw);
  } catch {
    return defaultPresentationConfig();
  }
}

export function savePresentationConfig(cfg) {
  const normalized = normalizePresentationConfig(cfg);
  localStorage.setItem(PRESENTATION_CONFIG_KEY, JSON.stringify(normalized));
  return normalized;
}

export function resetPresentationConfig() {
  const cfg = defaultPresentationConfig();
  savePresentationConfig(cfg);
  return cfg;
}

/** Enabled slides in order (runtime deck). Placeholders that are enabled are skipped in Phase 1. */
export function enabledPlayableSlides(cfg) {
  const c = normalizePresentationConfig(cfg);
  return c.slides.filter((s) => {
    if (!s.enabled) return false;
    const cat = SLIDE_CATALOG[s.type];
    if (cat?.placeholder) return false; // Phase 2/3 — skip even if toggled
    return s.type === 'opening' || s.type === 'worst' || s.type === 'best' || s.type === 'ending';
  });
}

/**
 * WORST reveal order of labels 1..count.
 * countdown → [count … 1] (announce higher-among-lows first, WORST 1 last)
 * countup → [1 … count]
 */
export function worstRevealOrder(count, order) {
  const n = clampWorstCount(count);
  const mode = normalizeOrder(order);
  if (mode === 'countup') return Array.from({ length: n }, (_, i) => i + 1);
  return Array.from({ length: n }, (_, i) => n - i);
}

/**
 * BEST ceremony order of competition ranks.
 * countdown → [n … 1], countup → [1 … n]
 */
export function bestRevealOrder(count, order) {
  const n = clampBestCount(count);
  const mode = normalizeOrder(order);
  if (mode === 'countup') return Array.from({ length: n }, (_, i) => i + 1);
  return Array.from({ length: n }, (_, i) => n - i);
}
