/**
 * Presentation builder config — data-driven deck.
 * Phase 1+2: opening / overview / worst / best / winners / distribution / final / ending
 * Phase 3 placeholders: customImage / customText
 */

export const MAX_WORST_COUNT = 3;
export const MAX_BEST_COUNT = 5;

export const PRESENTATION_CONFIG_KEY = 'prysm-presentation-config-v1';

/** @typedef {'countdown'|'countup'} OrderMode */
/** @typedef {'staged'|'all'} RevealMode */

export const SLIDE_CATALOG = {
  opening: { id: 'opening', label: 'OPENING', phase: 1 },
  overview: { id: 'overview', label: 'OVERVIEW', phase: 2 },
  worst: { id: 'worst', label: 'WORST', phase: 1 },
  best: { id: 'best', label: 'BEST', phase: 1 },
  winners: { id: 'winners', label: 'WINNERS', phase: 2 },
  distribution: { id: 'distribution', label: 'COLOR DISTRIBUTION', phase: 2 },
  finalResults: { id: 'finalResults', label: 'FINAL RESULTS', phase: 2 },
  ending: { id: 'ending', label: 'ENDING', phase: 1 },
  customImage: { id: 'customImage', label: 'CUSTOM IMAGE', phase: 3, placeholder: true },
  customText: { id: 'customText', label: 'CUSTOM TEXT', phase: 3, placeholder: true }
};

const PHASE2_TYPES = new Set(['overview', 'winners', 'distribution', 'finalResults']);
const PLAYABLE_TYPES = new Set([
  'opening',
  'overview',
  'worst',
  'best',
  'winners',
  'distribution',
  'finalResults',
  'ending'
]);

let _uid = 0;
export function newSlideUid() {
  _uid += 1;
  return `s${Date.now().toString(36)}_${_uid}`;
}

export function normalizeRevealMode(mode, fallback = 'staged') {
  if (mode === 'all' || mode === 'staged') return mode;
  return fallback === 'all' ? 'all' : 'staged';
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

export function defaultOverviewSettings() {
  return {
    showCount: true,
    showAvg: true,
    showMedian: true,
    /** @type {RevealMode} */
    revealMode: 'staged'
  };
}

export function defaultWinnersSettings() {
  return {
    showPlatinum: true,
    /** @type {RevealMode} */
    revealMode: 'all'
  };
}

export function defaultDistributionSettings() {
  return {
    showCounts: true,
    showPct: true,
    showChart: true,
    showPlatinum: true,
    noteRounding: true,
    /** @type {RevealMode} */
    revealMode: 'staged'
  };
}

export function defaultFinalSettings() {
  return {
    showCount: false,
    showAvg: false,
    showMedian: false,
    showMax: true,
    showMin: true,
    showRange: false,
    showPlatinum: true,
    showPct: false,
    /** @type {RevealMode} */
    revealMode: 'staged'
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

/** Default deck — Phase 1+2 order from spec. */
export function defaultPresentationConfig() {
  return {
    version: 1,
    slides: [
      makeSlide('opening', true, defaultOpeningSettings()),
      makeSlide('overview', true, defaultOverviewSettings()),
      makeSlide('worst', true, defaultWorstSettings()),
      makeSlide('best', true, defaultBestSettings()),
      makeSlide('winners', true, defaultWinnersSettings()),
      makeSlide('distribution', true, defaultDistributionSettings()),
      makeSlide('finalResults', true, defaultFinalSettings()),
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

function normalizeSlideSettings(type, settings) {
  const s = { ...(settings || {}) };
  if (type === 'opening') return { ...defaultOpeningSettings(), ...s };
  if (type === 'ending') return { ...defaultEndingSettings(), ...s };
  if (type === 'worst') {
    return {
      ...defaultWorstSettings(),
      ...s,
      count: clampWorstCount(s.count),
      order: normalizeOrder(s.order)
    };
  }
  if (type === 'best') {
    return {
      ...defaultBestSettings(),
      ...s,
      count: clampBestCount(s.count),
      order: normalizeOrder(s.order)
    };
  }
  if (type === 'overview') {
    return {
      ...defaultOverviewSettings(),
      ...s,
      revealMode: normalizeRevealMode(s.revealMode, 'staged')
    };
  }
  if (type === 'winners') {
    return {
      ...defaultWinnersSettings(),
      ...s,
      revealMode: normalizeRevealMode(s.revealMode, 'all')
    };
  }
  if (type === 'distribution') {
    return {
      ...defaultDistributionSettings(),
      ...s,
      revealMode: normalizeRevealMode(s.revealMode, 'staged')
    };
  }
  if (type === 'finalResults') {
    return {
      ...defaultFinalSettings(),
      ...s,
      revealMode: normalizeRevealMode(s.revealMode, 'staged')
    };
  }
  return s;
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
    const settings = normalizeSlideSettings(type, s.settings);
    // Phase3 placeholders stay off unless explicitly enabled (still skipped in play)
    const enabled = cat?.placeholder ? !!s.enabled : s.enabled !== false;
    return {
      uid: typeof s.uid === 'string' && s.uid ? s.uid : newSlideUid(),
      type,
      enabled,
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

/** Enabled slides in order (runtime deck). Phase 3 placeholders skipped. */
export function enabledPlayableSlides(cfg) {
  const c = normalizePresentationConfig(cfg);
  return c.slides.filter((s) => {
    if (!s.enabled) return false;
    const cat = SLIDE_CATALOG[s.type];
    if (cat?.placeholder) return false;
    return PLAYABLE_TYPES.has(s.type);
  });
}

export function isPhase2Type(type) {
  return PHASE2_TYPES.has(type);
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
