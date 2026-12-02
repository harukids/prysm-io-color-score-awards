/**
 * Presentation start validation (Phase 1).
 * Ties / BEST↔WORST overlap: blockers for LIVE; DEMO may warn.
 */
import { preflightAwards } from './ranking.js';
import {
  MAX_BEST_COUNT,
  MAX_WORST_COUNT,
  clampBestCount,
  clampWorstCount,
  enabledPlayableSlides,
  normalizePresentationConfig
} from './presentation-config.js';

/**
 * @param {object[]} entries
 * @param {object} config presentation config
 * @param {{ mode?: 'demo'|'live'|'rehearsal' }} [opts]
 */
export function validatePresentationStart(entries, config, { mode = 'live' } = {}) {
  const cfg = normalizePresentationConfig(config);
  const playable = enabledPlayableSlides(cfg);
  const blockers = [];
  const warnings = [];

  if (!playable.length) {
    blockers.push('有効な発表スライドがありません。構成ビルダーで少なくとも1つ有効にしてください。');
    return { ok: false, blockers, warnings, playable };
  }

  const worstSlide = playable.find((s) => s.type === 'worst');
  const bestSlide = playable.find((s) => s.type === 'best');
  const requireWorst = !!worstSlide;
  const requireBest = !!bestSlide;
  const minForLow = worstSlide ? clampWorstCount(worstSlide.settings?.count) : 0;
  const minForTop = bestSlide ? clampBestCount(bestSlide.settings?.count) : 0;

  // Spoiler: BEST before WORST is fine; WINNERS before BEST would be Phase2.
  // Opening after content etc. — light warnings only.
  const types = playable.map((s) => s.type);
  if (types.includes('ending') && types.indexOf('ending') !== types.length - 1) {
    warnings.push('ENDING が最後ではありません。意図どおりか確認してください。');
  }
  if (types.includes('opening') && types.indexOf('opening') !== 0) {
    warnings.push('OPENING が先頭ではありません。意図どおりか確認してください。');
  }

  // Title-only decks (opening/ending) may run without measurement data.
  if (!requireBest && !requireWorst) {
    return { ok: blockers.length === 0, blockers, warnings, playable, minForTop, minForLow, requireBest, requireWorst };
  }

  const strict = mode === 'live';
  const pf = preflightAwards(entries, {
    minForTop: minForTop || MAX_BEST_COUNT,
    minForLow: minForLow || MAX_WORST_COUNT,
    requireBest,
    requireWorst,
    strictTies: strict,
    blockOverlap: strict && requireBest && requireWorst
  });

  blockers.push(...pf.blockers);
  warnings.push(...pf.warnings);

  // DEMO: do not block on soft issues beyond empty data
  if (mode === 'demo' && blockers.length && entries.length > 0) {
    // Keep hard data errors; demote count/tie/overlap to warnings for demo convenience
    const hard = [];
    const soft = [];
    for (const b of blockers) {
      if (/測定データ|氏名が空|不正なスコア/.test(b)) hard.push(b);
      else soft.push(b);
    }
    blockers.length = 0;
    blockers.push(...hard);
    warnings.push(...soft);
  }

  return {
    ok: blockers.length === 0,
    blockers,
    warnings,
    playable,
    minForTop,
    minForLow,
    requireBest,
    requireWorst
  };
}
