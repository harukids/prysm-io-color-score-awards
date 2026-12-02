/**
 * Built-in + user-named presentation presets.
 * Never includes measurement entries or personal scores/names.
 */
import {
  defaultBestSettings,
  defaultDistributionSettings,
  defaultEndingSettings,
  defaultFinalSettings,
  defaultOpeningSettings,
  defaultOverviewSettings,
  defaultPresentationConfig,
  defaultWinnersSettings,
  defaultWorstSettings,
  newSlideUid,
  normalizePresentationConfig
} from './presentation-config.js';
import { PRESENTATION_PRESETS_KEY, configForPreset } from './presentation-storage.js';

function slide(type, enabled, settings) {
  return { uid: newSlideUid(), type, enabled: !!enabled, settings: settings || {} };
}

/** STANDARD CONTEST — full ceremony deck */
export function presetStandardContest() {
  return {
    id: 'builtin-standard-contest',
    name: 'STANDARD CONTEST',
    builtin: true,
    config: defaultPresentationConfig()
  };
}

/** MEASUREMENT EVENT — stats focused, no awards ceremony */
export function presetMeasurementEvent() {
  return {
    id: 'builtin-measurement-event',
    name: 'MEASUREMENT EVENT',
    builtin: true,
    config: normalizePresentationConfig({
      slides: [
        slide('opening', true, defaultOpeningSettings()),
        slide('overview', true, defaultOverviewSettings()),
        slide('distribution', true, defaultDistributionSettings()),
        slide('finalResults', true, {
          ...defaultFinalSettings(),
          showCount: true,
          showAvg: true,
          showMedian: true,
          showMax: true,
          showMin: true,
          showPlatinum: true
        }),
        slide('ending', true, defaultEndingSettings())
      ]
    })
  };
}

/** SIMPLE AWARDS — opening + best + winners + ending */
export function presetSimpleAwards() {
  return {
    id: 'builtin-simple-awards',
    name: 'SIMPLE AWARDS',
    builtin: true,
    config: normalizePresentationConfig({
      slides: [
        slide('opening', true, defaultOpeningSettings()),
        slide('best', true, defaultBestSettings()),
        slide('winners', true, defaultWinnersSettings()),
        slide('ending', true, defaultEndingSettings())
      ]
    })
  };
}

export function listBuiltinPresets() {
  return [presetStandardContest(), presetMeasurementEvent(), presetSimpleAwards()];
}

function loadUserPresetsRaw() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRESENTATION_PRESETS_KEY) || '{"items":[]}');
    const items = Array.isArray(raw?.items) ? raw.items : [];
    return items
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.config)
      .map((p) => ({
        id: p.id,
        name: String(p.name).slice(0, 80),
        builtin: false,
        createdAt: p.createdAt || 0,
        config: normalizePresentationConfig(configForPreset(p.config))
      }));
  } catch {
    return [];
  }
}

function saveUserPresetsRaw(items) {
  localStorage.setItem(
    PRESENTATION_PRESETS_KEY,
    JSON.stringify({ version: 1, items: items.map((p) => ({ ...p, config: configForPreset(p.config) })) })
  );
}

export function listAllPresets() {
  return [...listBuiltinPresets(), ...loadUserPresetsRaw()];
}

export function getPresetById(id) {
  return listAllPresets().find((p) => p.id === id) || null;
}

/** Save current deck as a named user preset (no measurement data). */
export function saveNamedPreset(name, cfg) {
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('プリセット名を入力してください');
  const items = loadUserPresetsRaw();
  const id = `user_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const item = {
    id,
    name: trimmed.slice(0, 80),
    builtin: false,
    createdAt: Date.now(),
    config: normalizePresentationConfig(configForPreset(cfg))
  };
  items.push(item);
  saveUserPresetsRaw(items);
  return item;
}

export function deleteNamedPreset(id) {
  if (!id || String(id).startsWith('builtin-')) return false;
  const next = loadUserPresetsRaw().filter((p) => p.id !== id);
  saveUserPresetsRaw(next);
  return true;
}

/** Apply preset → returns normalized config. Does not touch measurement storage. */
export function applyPresetConfig(presetOrId) {
  const p = typeof presetOrId === 'string' ? getPresetById(presetOrId) : presetOrId;
  if (!p) throw new Error('プリセットが見つかりません');
  return normalizePresentationConfig(configForPreset(p.config));
}
