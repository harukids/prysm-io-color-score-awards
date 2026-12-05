/**
 * Presentation builder config — data-driven deck.
 * Phase 1–3: built-in slides + CUSTOM IMAGE / CUSTOM TEXT
 */

export const MAX_WORST_COUNT = 3;
export const MAX_BEST_COUNT = 5;

export const PRESENTATION_CONFIG_KEY = 'prysm-presentation-config-v1';

/** @typedef {'countdown'|'countup'} OrderMode */
/** @typedef {'staged'|'all'} RevealMode */

export const TEXT_TEMPLATES = {
  plain: { id: 'plain', label: 'シンプル', title: '', subTitle: '', body: '' },
  thankYou: {
    id: 'thankYou',
    label: 'Thank you',
    title: 'Thank you',
    subTitle: 'PRYSM iO COLOR SCORE AWARDS',
    body: ''
  },
  announcement: {
    id: 'announcement',
    label: 'お知らせ',
    title: 'お知らせ',
    subTitle: '',
    body: 'こちらにご案内文を入力してください'
  },
  intermission: {
    id: 'intermission',
    label: '休憩',
    title: 'Intermission',
    subTitle: 'しばらくお待ちください',
    body: ''
  }
};

export const SLIDE_CATALOG = {
  opening: { id: 'opening', label: 'OPENING', phase: 1 },
  overview: { id: 'overview', label: 'OVERVIEW', phase: 2 },
  worst: { id: 'worst', label: 'WORST', phase: 1 },
  best: { id: 'best', label: 'BEST', phase: 1 },
  winners: { id: 'winners', label: 'WINNERS', phase: 2 },
  distribution: { id: 'distribution', label: 'COLOR DISTRIBUTION', phase: 2 },
  finalResults: { id: 'finalResults', label: 'FINAL RESULTS', phase: 2 },
  ending: { id: 'ending', label: 'ENDING', phase: 1 },
  customImage: { id: 'customImage', label: 'CUSTOM IMAGE', phase: 3 },
  customText: { id: 'customText', label: 'CUSTOM TEXT', phase: 3 }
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
  'ending',
  'customImage',
  'customText'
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
    mainTitle: 'PRYSM iO™',
    subTitle: 'COLOR SCORE AWARDS',
    eventName: '',
    date: 'DECEMBER 20, 2026',
    organizer: ''
  };
}

export function defaultEndingSettings() {
  return {
    mainTitle: 'PRYSM iO™',
    subTitle: 'COLOR SCORE AWARDS',
    thankYou: 'Thank you',
    eventName: '',
    date: 'DECEMBER 20, 2026'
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

export function defaultCustomImageSettings() {
  return {
    imageId: '',
    label: ''
  };
}

export function defaultCustomTextSettings() {
  return {
    template: 'plain',
    title: '',
    subTitle: '',
    body: ''
  };
}

export function applyTextTemplate(templateId) {
  const t = TEXT_TEMPLATES[templateId] || TEXT_TEMPLATES.plain;
  return {
    template: t.id,
    title: t.title,
    subTitle: t.subTitle,
    body: t.body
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

/** Public helper for builder: create a new custom slide. */
export function createCustomSlide(type) {
  if (type === 'customImage') return makeSlide('customImage', true, defaultCustomImageSettings());
  if (type === 'customText') return makeSlide('customText', true, defaultCustomTextSettings());
  throw new Error('unsupported custom type');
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
  if (type === 'customImage') {
    return {
      ...defaultCustomImageSettings(),
      ...s,
      imageId: typeof s.imageId === 'string' ? s.imageId : '',
      label: typeof s.label === 'string' ? s.label : ''
    };
  }
  if (type === 'customText') {
    const template = TEXT_TEMPLATES[s.template] ? s.template : 'plain';
    return {
      ...defaultCustomTextSettings(),
      ...s,
      template,
      title: typeof s.title === 'string' ? s.title : '',
      subTitle: typeof s.subTitle === 'string' ? s.subTitle : '',
      body: typeof s.body === 'string' ? s.body : ''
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
    const settings = normalizeSlideSettings(type, s.settings);
    return {
      uid: typeof s.uid === 'string' && s.uid ? s.uid : newSlideUid(),
      type,
      enabled: s.enabled !== false,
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

/** Enabled slides in order (runtime deck). */
export function enabledPlayableSlides(cfg) {
  const c = normalizePresentationConfig(cfg);
  return c.slides.filter((s) => s.enabled && PLAYABLE_TYPES.has(s.type));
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
