/**
 * Local-only measurement persistence. Never sends participant data to servers.
 * Presentation deck / presets / images / progress live in separate keys/IDB
 * (see presentation-storage.js). Resetting presentation config must not clear these.
 */
export const STORAGE_KEY = 'prysm-awards-v2';
export const META_KEY = 'prysm-awards-meta-v2';

export function loadEntries() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (x) =>
        x &&
        typeof x.id === 'string' &&
        typeof x.name === 'string' &&
        Number.isInteger(x.score) &&
        x.score >= 0 &&
        x.score <= 1200
    );
  } catch {
    return [];
  }
}

export function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export function loadMeta() {
  try {
    return {
      eventName: 'PRYSM iO COLOR SCORE AWARDS',
      date: '2026-12-20',
      mode: 'ceremony',
      isSample: false,
      ...(JSON.parse(localStorage.getItem(META_KEY) || '{}') || {})
    };
  } catch {
    return {
      eventName: 'PRYSM iO COLOR SCORE AWARDS',
      date: '2026-12-20',
      mode: 'ceremony',
      isSample: false
    };
  }
}

export function saveMeta(meta) {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
