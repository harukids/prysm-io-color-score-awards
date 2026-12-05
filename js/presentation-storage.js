/**
 * Storage key map — measurement data is never mixed into presentation config/presets.
 *
 * Separation:
 * - Measurement entries / meta  → store.js (STORAGE_KEY / META_KEY)
 * - Presentation deck config    → PRESENTATION_CONFIG_KEY
 * - Named presets               → PRESENTATION_PRESETS_KEY
 * - Image blobs                 → IndexedDB (media-store.js)
 * - Ephemeral progress          → PRESENTATION_PROGRESS_KEY (cleared freely)
 */

export {
  STORAGE_KEY as MEASUREMENT_ENTRIES_KEY,
  META_KEY as MEASUREMENT_META_KEY
} from './store.js';

export { PRESENTATION_CONFIG_KEY } from './presentation-config.js';
export const PRESENTATION_PRESETS_KEY = 'prysm-presentation-presets-v1';
export const PRESENTATION_PROGRESS_KEY = 'prysm-presentation-progress-v1';
export { MEDIA_DB_NAME } from './media-store.js';

/** Clear only presentation progress (not measurement, not deck, not images). */
export function clearPresentationProgress() {
  try {
    localStorage.removeItem(PRESENTATION_PROGRESS_KEY);
  } catch {
    /* ignore */
  }
}

export function loadPresentationProgress() {
  try {
    return JSON.parse(localStorage.getItem(PRESENTATION_PROGRESS_KEY) || 'null');
  } catch {
    return null;
  }
}

export function savePresentationProgress(state) {
  try {
    localStorage.setItem(PRESENTATION_PROGRESS_KEY, JSON.stringify(state || {}));
  } catch {
    /* ignore quota */
  }
}

/**
 * Collect imageIds referenced by a presentation config (for prune / preset export).
 */
export function collectImageIdsFromConfig(cfg) {
  const ids = [];
  for (const s of cfg?.slides || []) {
    if (s?.type === 'customImage' && s.settings?.imageId) ids.push(s.settings.imageId);
  }
  return ids;
}

/**
 * Strip anything that must never enter a preset (personal / measurement).
 * Presets keep deck structure + custom text + imageId refs (blobs stay in IDB).
 */
export function configForPreset(cfg) {
  return {
    version: 1,
    slides: (cfg?.slides || []).map((s) => ({
      uid: s.uid,
      type: s.type,
      enabled: !!s.enabled,
      settings: { ...(s.settings || {}) }
    }))
  };
}
